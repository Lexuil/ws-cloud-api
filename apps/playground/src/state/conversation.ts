import { reactive, ref, shallowReactive } from 'vue'

import type { WebhookEvent } from 'ws-cloud-api/webhooks'

import type { Bubble } from '@/lib/bubble'
import type { Body, Exchange } from '@/lib/trace'

import { asData, asText } from '@/lib/data'

interface ChatMessage {
  id: string
  /** The phone belongs to the customer, so the messages of the business are the received ones. */
  from: 'business' | 'customer'
  bubble: Bubble
  time: string
  /** What the webhooks say about a message of the business. */
  status?: string
  /** Whether the business marked a message of the customer as read. */
  isRead?: boolean
  businessReaction?: string
  customerReaction?: string
  quoted?: string
}

const messages = reactive<ChatMessage[]>([])
const isTyping = ref(false)
/** Local copies of the uploaded files, by their media ID. */
const uploadedFiles = shallowReactive(new Map<string, string>())
const fileUrls = new WeakMap<Blob, string>()

let typingTimer: ReturnType<typeof setTimeout> | undefined = undefined

function stopTyping(): void {
  clearTimeout(typingTimer)
  isTyping.value = false
}

function formatTime(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

function summarize(id: string | undefined): string | undefined {
  const message = messages.find((item) => item.id === id)
  return message?.bubble.text ?? (message === undefined ? undefined : 'Message')
}

function addMessage(message: Omit<ChatMessage, 'time' | 'quoted'> & { contextId?: string }): void {
  const { contextId, ...rest } = message
  messages.push({ ...rest, quoted: summarize(contextId), time: formatTime() })
}

function getJson(body: Body | undefined): Record<string, unknown> {
  return body?.kind === 'json' ? asData(body.value) : {}
}

/** Keeps a copy of an upload, so that the preview can show a file that only has an ID. */
function rememberUpload({ body, response }: Exchange): void {
  const id = asText(getJson(response)['id'])
  const file =
    body.kind === 'form' ? body.entries.find(([name]) => name === 'file')?.[1] : undefined
  if (id === undefined || !(file instanceof File)) {
    return
  }
  const url = fileUrls.get(file) ?? URL.createObjectURL(file)
  fileUrls.set(file, url)
  uploadedFiles.set(id, url)
}

/** Shows the effect of a request that Meta accepted. */
function applyExchange({ body, response, status, url }: Exchange, getBubble: GetBubble): void {
  if (status !== 200 || !new URL(url).pathname.endsWith('/messages')) {
    return
  }
  const message = getJson(body)
  if (message['status'] === 'read') {
    const index = messages.findIndex((item) => item.id === message['message_id'])
    // The sample ID is not in the chat, so it means the last message.
    const read = index === -1 ? messages : messages.slice(0, index + 1)
    for (const item of read.filter(({ from }) => from === 'customer')) {
      item.isRead = true
    }
    if (message['typing_indicator'] !== undefined) {
      stopTyping()
      isTyping.value = true
      typingTimer = setTimeout(stopTyping, 25_000)
    }
    return
  }

  stopTyping()
  if (message['type'] === 'reaction') {
    const reaction = asData(message['reaction'])
    const target =
      messages.find((item) => item.id === reaction['message_id']) ??
      messages.findLast((item) => item.from === 'customer')
    if (target !== undefined) {
      target.businessReaction = asText(reaction['emoji'])
    }
    return
  }
  const sent = asData([getJson(response)['messages']].flat().at(0))
  addMessage({
    bubble: getBubble(message),
    contextId: asText(asData(message['context'])['message_id']),
    from: 'business',
    id: asText(sent['id']) ?? '',
    status: 'accepted'
  })
}

type GetBubble = (message: Record<string, unknown>) => Bubble

function applyEvents(events: WebhookEvent[]): void {
  for (const event of events) {
    const message =
      event.type === 'status' ? messages.find((item) => item.id === event.messageId) : undefined
    if (message !== undefined && event.type === 'status') {
      message.status = event.status
    }
  }
}

function clearConversation(): void {
  messages.splice(0)
  stopTyping()
}

export {
  addMessage,
  applyEvents,
  applyExchange,
  clearConversation,
  isTyping,
  messages,
  rememberUpload,
  uploadedFiles
}
export type { ChatMessage }
