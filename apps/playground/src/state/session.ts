import { computed, reactive, ref, shallowReactive, shallowRef, watch } from 'vue'

import type { WhatsAppError } from 'ws-cloud-api'
import type { WebhookEvent } from 'ws-cloud-api/webhooks'

import { WhatsAppClient } from 'ws-cloud-api'
import { schemas } from 'ws-cloud-api/arktype'
import { parseWebhook } from 'ws-cloud-api/webhooks'

import type { Bubble } from '@/lib/bubble'
import type { Snippet } from '@/lib/code'
import type { Data } from '@/lib/data'
import type { Failure } from '@/lib/simulator'
import type { Exchange } from '@/lib/trace'
import type { Lookup, Operation } from '@/operations/define'

import { toBubble, toTemplateBubble } from '@/lib/bubble'
import { createSnippet, createWebhookSnippet } from '@/lib/code'
import { asData, asList, asText, isData } from '@/lib/data'
import { Simulator } from '@/lib/simulator'
import { getComponent } from '@/lib/templates'
import { createTracedFetch } from '@/lib/trace'
import { createMessageId, createMessageWebhook, replies, samples } from '@/lib/webhooks'
import { findOperation, operations } from '@/operations'
import { USER_ID, USER_PHONE } from '@/operations/samples'

import {
  connection,
  getDraftOptions,
  getLiveOptions,
  settings,
  simulatedApp,
  simulatedOptions
} from './connection'
import {
  addMessage,
  applyEvents,
  applyExchange,
  clearConversation,
  messages,
  rememberUpload
} from './conversation'

type Outcome = { isOk: true; value: unknown } | { isOk: false; error: WhatsAppError }

/** One call to the library, from the code to the result. */
interface Call {
  kind: 'call'
  operation: Operation
  code: Snippet
  exchanges: Exchange[]
  /** Missing while it runs, and in the draft. */
  outcome?: Outcome
  isLive: boolean
}

/** One request that Meta sends to your server. */
interface Webhook {
  kind: 'webhook'
  payload: unknown
  events: WebhookEvent[]
  code: string
}

type Activity = (Call | Webhook) & { id: number; time: string }

const WEBHOOK_PAGE = 'webhooks.inspect'
const TIMEOUT_MS = 4000

const route = ref(location.hash.slice(2))
const isWebhookPage = computed(() => route.value === WEBHOOK_PAGE)
const operation = computed(() => findOperation(route.value) ?? operations[0])

window.addEventListener('hashchange', () => {
  route.value = location.hash.slice(2)
})

function open(id: string): void {
  location.hash = `#/${id}`
}

/** What the user wrote in each form. Each change replaces the value, so files are never proxied. */
const inputs = shallowReactive(new Map<string, Data>())
const input = computed({
  get: () => inputs.get(operation.value.id) ?? operation.value.examples.at(0)?.input ?? {},
  set: (value: Data) => {
    inputs.set(operation.value.id, value)
  }
})

/** Shared by all the messages. */
const target = reactive({
  callbackData: '',
  isUserId: false,
  phone: USER_PHONE,
  replyTo: '',
  userId: USER_ID
})

const failure = ref<Failure>('none')
const activities = shallowReactive<Activity[]>([])
/** The activity in the panel. Without it, the panel shows the draft. */
const selectedId = ref<number>()
const selected = computed(() => activities.find((item) => item.id === selectedId.value))
const isRunning = ref(false)

let nextId = 1

function addActivity(activity: Call | Webhook): number {
  const id = nextId
  nextId += 1
  activities.unshift({ ...activity, id, time: new Date().toLocaleTimeString() })
  return id
}

function replaceActivity(id: number, changes: Partial<Call>): void {
  const index = activities.findIndex((item) => item.id === id)
  const current = activities[index]
  if (current?.kind === 'call') {
    activities[index] = { ...current, ...changes }
  }
}

function toWebhook(payload: unknown): Webhook {
  const events = parseWebhook(payload)
  return { code: createWebhookSnippet(events), events, kind: 'webhook', payload }
}

function receiveWebhook(payload: unknown): number {
  const webhook = toWebhook(payload)
  applyEvents(webhook.events)
  return addActivity(webhook)
}

/** The failure is fixed when the run starts, so that changing it later does not affect the run. */
let activeFailure: Failure = 'none'
let conversationVersion = 0

const simulator = new Simulator({
  getFailure: () => activeFailure,
  latencyMs: 350,
  onWebhook: (payload, delayMs) => {
    const current = conversationVersion
    setTimeout(() => {
      // A webhook of a chat that was cleared means nothing in the new one.
      if (current === conversationVersion) {
        receiveWebhook(payload)
      }
    }, delayMs)
  }
})

/** Templates of the account, to show their content in the phone. */
const liveTemplates = shallowRef<Data[]>([])
const knownTemplates = computed(() =>
  settings.isLive ? liveTemplates.value : [...simulator.templates]
)

function getBubble(message: Data): Bubble {
  return toBubble(message, settings.isLive ? liveTemplates.value : simulator.templates)
}

function getTarget({ target: kind }: Operation): Data {
  if (kind === undefined) {
    return {}
  }
  return {
    ...(target.isUserId && kind !== 'phone' ? { recipient: target.userId } : { to: target.phone }),
    ...(kind !== 'user' && target.replyTo !== '' ? { replyTo: target.replyTo } : {}),
    ...(kind !== 'user' && target.callbackData !== '' ? { callbackData: target.callbackData } : {})
  }
}

function getArguments(current: Operation, value: Data): unknown[] {
  return current.getArguments({ ...getTarget(current), ...value })
}

function toUnexpectedError(error: unknown): Outcome {
  const message = error instanceof Error ? error.message : String(error)
  return {
    error: {
      code: 'VALIDATION_ERROR',
      issues: [{ message }],
      message: 'The library cannot use this input. Its types do not allow it.'
    },
    isOk: false
  }
}

async function execute(
  current: Operation,
  args: unknown[],
  client: WhatsAppClient
): Promise<Outcome> {
  try {
    const result = await current.run(client, args)
    return result.isOk()
      ? { isOk: true, value: result.value }
      : { error: result.error, isOk: false }
  } catch (error: unknown) {
    // The JSON of the user can have any shape, also one that the types do not allow.
    return toUnexpectedError(error)
  }
}

interface Draft extends Call {
  /** Why the schemas would reject it. */
  invalid?: WhatsAppError
}

const draft = shallowRef<Draft>()
let draftVersion = 0

/** Runs the library against a simulator that is thrown away, to show what it would send. */
async function updateDraft(): Promise<void> {
  draftVersion += 1
  const version = draftVersion
  const current = operation.value
  const args = getArguments(current, input.value)
  const exchanges: Exchange[] = []
  const options = {
    ...getDraftOptions(),
    ...(current.serverOnly === undefined ? {} : simulatedApp)
  }
  const simulate = async (isValidated: boolean): Promise<Outcome> =>
    execute(
      current,
      args,
      new WhatsAppClient({
        ...options,
        fetch: createTracedFetch(new Simulator({ isDraft: true }).transport, (exchange) => {
          if (!isValidated) {
            exchanges.push(exchange)
            rememberUpload(exchange)
          }
        }),
        schemas: isValidated ? schemas : undefined
      })
    )

  const outcome = await simulate(false)
  const validated = settings.isValidated ? await simulate(true) : outcome
  if (version === draftVersion) {
    draft.value = {
      code: createSnippet(current, args, { isValidated: settings.isValidated }),
      exchanges,
      invalid:
        !validated.isOk && validated.error.code === 'VALIDATION_ERROR'
          ? validated.error
          : undefined,
      isLive: settings.isLive,
      kind: 'call',
      operation: current
    }
  }
}

watch(
  [operation, input, target, () => ({ ...settings }), connection],
  () => {
    void updateDraft()
  },
  { immediate: true }
)

watch(operation, () => {
  selectedId.value = undefined
  failure.value = 'none'
})

watch([input, target], () => {
  selectedId.value = undefined
})

/** The message that the phone shows before it is sent. */
const draftBubble = computed((): Bubble | undefined => {
  const current = draft.value
  if (current === undefined || current.operation !== operation.value) {
    return undefined
  }
  if (current.operation.preview === 'template') {
    const template = input.value['changes'] ?? input.value
    return toTemplateBubble(asData(template))
  }
  const body = current.exchanges.findLast(({ url }) => url.endsWith('/messages'))?.body
  const message = body?.kind === 'json' ? asData(body.value) : {}
  return message['type'] === undefined || message['type'] === 'reaction'
    ? undefined
    : toBubble(message, knownTemplates.value)
})

/** Editors with a text that is not valid JSON. */
const invalidInputs = shallowReactive(new Set<string>())

/** What is missing to run the operation with the real API. */
const blocker = computed((): { message: string; isConnection: boolean } | undefined => {
  if (invalidInputs.size > 0) {
    return { isConnection: false, message: 'Fix the JSON first.' }
  }
  const current = operation.value
  if (!settings.isLive) {
    return undefined
  }
  if (current.serverOnly !== undefined) {
    return { isConnection: false, message: current.serverOnly }
  }
  if (connection.token === '') {
    return { isConnection: true, message: 'Add your access token to use the real API.' }
  }
  const urls = draft.value?.exchanges.map((exchange) => exchange.url).join(' ') ?? ''
  if (urls.includes('/PHONE_NUMBER_ID')) {
    return { isConnection: true, message: 'This operation needs the phone number ID.' }
  }
  if (urls.includes('/BUSINESS_ACCOUNT_ID')) {
    return { isConnection: true, message: 'This operation needs the business account ID.' }
  }
  const recipient = getTarget(current)
  return recipient['to'] === '' || recipient['recipient'] === ''
    ? { isConnection: false, message: 'Write who receives the message.' }
    : undefined
})

function createRunClient(current: Operation, onExchange: (exchange: Exchange) => void) {
  const { isLive, isValidated } = settings
  return new WhatsAppClient({
    ...(isLive ? getLiveOptions() : simulatedOptions),
    ...(isLive || current.serverOnly === undefined ? {} : simulatedApp),
    fetch: createTracedFetch(isLive ? undefined : simulator.transport, onExchange),
    schemas: isValidated ? schemas : undefined,
    // Waiting for the real timeout would not teach anything else.
    timeoutMs: isLive ? undefined : TIMEOUT_MS
  })
}

async function run(): Promise<void> {
  if (isRunning.value || blocker.value !== undefined) {
    return
  }
  const current = operation.value
  const args = getArguments(current, input.value)
  const { isLive, isValidated } = settings
  const exchanges: Exchange[] = []
  activeFailure = isLive ? 'none' : failure.value

  isRunning.value = true
  const id = addActivity({
    code: createSnippet(current, args, { isValidated }),
    exchanges: [],
    isLive,
    kind: 'call',
    operation: current
  })
  selectedId.value = id

  const client = createRunClient(current, (exchange) => {
    exchanges.push(exchange)
    rememberUpload(exchange)
    applyExchange(exchange, getBubble)
    replaceActivity(id, { exchanges: [...exchanges] })
  })
  const outcome = await execute(current, args, client)
  replaceActivity(id, { exchanges: [...exchanges], outcome })
  activeFailure = 'none'
  isRunning.value = false
}

/** Sends something as the customer, and shows the webhook that your server would receive. */
function replyAsCustomer(content: Data, echo: string, contextId?: string): void {
  const id = createMessageId()
  addMessage({ bubble: { actions: [], text: echo }, contextId, from: 'customer', id })
  selectedId.value = receiveWebhook(createMessageWebhook(id, content, { contextId }))
}

/** Opens the webhook that tells why a message was not delivered. */
function showFailure(messageId: string): void {
  selectedId.value = activities.find(
    (activity) =>
      activity.kind === 'webhook' &&
      activity.events.some((event) => event.type === 'status' && event.messageId === messageId)
  )?.id
}

function writeAsCustomer(text: string): void {
  replyAsCustomer(replies.text(text), text)
}

function reactAsCustomer(messageId: string, emoji: string): void {
  const message = messages.find((item) => item.id === messageId)
  if (message === undefined) {
    return
  }
  const next = message.customerReaction === emoji ? undefined : emoji
  message.customerReaction = next
  selectedId.value = receiveWebhook(
    createMessageWebhook(createMessageId(), replies.reaction(messageId, next))
  )
}

const webhookText = ref(JSON.stringify(samples[0].payload(), undefined, 2))
/** What the inspector of webhooks shows. */
const webhookDraft = computed((): Webhook | { error: string } => {
  try {
    return toWebhook(JSON.parse(webhookText.value))
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
})

interface LookupItem {
  value: string
  label: string
  details?: string
  /** Content that helps to recognize it. */
  text?: string
  /** Other fields that the choice fills. */
  item: Data
}

const lookupCalls = {
  flows: async (client: WhatsAppClient) => client.flows.listAll({ fields: ['name', 'status'] }),
  qrCodes: async (client: WhatsAppClient) => client.qrCodes.listAll(),
  templates: async (client: WhatsAppClient) => client.templates.listAll()
}

function toLookupItem(kind: Lookup, item: Data): LookupItem {
  const read = (key: string): string => asText(item[key]) ?? ''
  switch (kind) {
    case 'templates': {
      return {
        details: `${read('language')} · ${read('status')}`,
        item,
        label: read('name'),
        text: asText(getComponent(item, 'BODY')?.['text']),
        value: read('name')
      }
    }
    case 'flows': {
      return { details: read('status'), item, label: read('name'), value: read('id') }
    }
    default: {
      return { details: read('message'), item, label: read('code'), value: read('code') }
    }
  }
}

/** Reads the objects of the account that can fill a field. */
async function lookUp(kind: Lookup): Promise<LookupItem[] | WhatsAppError> {
  if (kind === 'receivedMessages') {
    return messages
      .filter((message) => message.from === 'customer')
      .map(({ bubble, id, time }) => ({
        details: time,
        item: {},
        label: bubble.text ?? 'Message',
        value: id
      }))
      .toReversed()
  }
  const isLive = settings.isLive
  const client = new WhatsAppClient(
    isLive
      ? getLiveOptions()
      : { ...simulatedOptions, fetch: createTracedFetch(simulator.transport, () => undefined) }
  )
  const result = await lookupCalls[kind](client)
  if (result.isErr()) {
    return result.error
  }
  const items = asList(result.value).filter(isData)
  if (kind === 'templates' && isLive) {
    liveTemplates.value = items
  }
  return items.map((item) => toLookupItem(kind, item))
}

function clearActivity(): void {
  conversationVersion += 1
  activities.splice(0)
  selectedId.value = undefined
  clearConversation()
}

// What was sent to one side must not look as if it had been sent to the other one.
watch(
  () => settings.isLive,
  (isLive) => {
    clearActivity()
    // The placeholders are not real people, and a real person must not be in the simulator.
    Object.assign(target, {
      callbackData: '',
      phone: isLive ? '' : USER_PHONE,
      replyTo: '',
      userId: isLive ? '' : USER_ID
    })
  }
)

export {
  activities,
  blocker,
  clearActivity,
  draft,
  draftBubble,
  failure,
  getBubble,
  input,
  invalidInputs,
  isRunning,
  isWebhookPage,
  lookUp,
  open,
  operation,
  reactAsCustomer,
  replyAsCustomer,
  run,
  selected,
  selectedId,
  showFailure,
  target,
  WEBHOOK_PAGE,
  webhookDraft,
  webhookText,
  writeAsCustomer
}
export type { Activity, Call, Draft, LookupItem, Outcome, Webhook }
