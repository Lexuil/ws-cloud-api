import { shallowReactive } from 'vue'

import {
  APP_ID,
  BUSINESS_ACCOUNT_ID,
  FLOW_ID,
  IMAGE,
  MEDIA_ID,
  PHONE_NUMBER_ID,
  toPreviewUrl,
  USER_ID,
  USER_PHONE
} from '@/operations/samples'

import type { Data } from './data'
import type { GraphRequest, Transport } from './trace'

import { asData, asList, asText } from './data'
import { getComponent, getVariables } from './templates'
import { createAccountWebhook, createMessageId, createStatusWebhook } from './webhooks'

/** What goes wrong in the next request. */
type Failure =
  | 'none'
  | 'windowClosed'
  | 'undeliverable'
  | 'invalidToken'
  | 'rateLimit'
  | 'serverError'
  | 'network'
  | 'timeout'

const failures: {
  id: Failure
  label: string
  /** Which messages can fail like this. By default, any operation. */
  kinds?: ('message' | 'template')[]
}[] = [
  { id: 'none', label: 'Everything works' },
  // Templates do not need the window.
  { id: 'windowClosed', label: 'The 24-hour window is closed', kinds: ['message'] },
  { id: 'undeliverable', label: 'It cannot be delivered', kinds: ['message', 'template'] },
  { id: 'invalidToken', label: 'The token expired' },
  { id: 'rateLimit', label: 'Too many messages' },
  { id: 'serverError', label: 'Meta has a problem' },
  { id: 'network', label: 'The connection is lost' },
  { id: 'timeout', label: 'Meta does not answer in time' }
]

interface SimulatorOptions {
  /** Meta's webhooks, which arrive after the response. */
  onWebhook?: (payload: Data, delayMs: number) => void
  getFailure?: () => Failure
  /** Accepts any ID. Used to show the requests while the form is incomplete. */
  isDraft?: boolean
  latencyMs?: number
}

const deliveryErrors: Partial<Record<Failure, Data>> = {
  undeliverable: {
    code: 131_026,
    error_data: { details: 'The recipient may not use WhatsApp, or has an old version.' },
    message: 'Message undeliverable',
    title: 'Message undeliverable'
  },
  windowClosed: {
    code: 131_047,
    error_data: { details: 'More than 24 hours have passed since the recipient last replied.' },
    message: 'Re-engagement message',
    title: 'Re-engagement message'
  }
}

const success = { success: true }

function createId(): string {
  return String(Math.floor(1e15 + Math.random() * 9e15))
}

function reject(status: number, code: number, message: string, details?: string): Response {
  return Response.json(
    {
      error: {
        code,
        ...(details === undefined
          ? {}
          : { error_data: { details, messaging_product: 'whatsapp' } }),
        fbtrace_id: 'ASimulatedTraceId',
        message: `(#${code}) ${message}`,
        type: 'OAuthException'
      }
    },
    { status }
  )
}

function missing(id: string): Response {
  return reject(
    400,
    100,
    'Invalid parameter',
    `The object "${id}" does not exist in the simulator. List the objects to see their IDs.`
  )
}

/** Returns a page of a list, with the fields that were asked for. */
function page(items: Data[], { searchParams }: URL): Response {
  const fields = searchParams.get('fields')?.split(',')
  const limit = Number(searchParams.get('limit') ?? 25)
  // The pages of `listAll` are small, to show how it follows them.
  const size = limit >= 100 ? 2 : Math.max(1, limit)
  const start = Number(searchParams.get('after') ?? 0)
  const end = start + size
  return Response.json({
    data: items.slice(start, end).map((item) => select(item, fields)),
    paging: {
      cursors: { after: String(end), before: String(start) },
      ...(end < items.length ? { next: 'https://graph.facebook.com/next' } : {})
    }
  })
}

function select(item: Data, fields: string[] | undefined): Data {
  const entries = Object.entries(item).filter(
    ([key]) => fields === undefined || key === 'id' || fields.includes(key)
  )
  const { id, name, ...rest } = Object.fromEntries(entries)
  return { ...(id === undefined ? {} : { id }), ...(name === undefined ? {} : { name }), ...rest }
}

function createTemplates(): Data[] {
  const defaults = {
    language: 'en_US',
    parameter_format: 'POSITIONAL',
    quality_score: { score: 'GREEN' },
    rejected_reason: 'NONE',
    status: 'APPROVED'
  }
  return [
    {
      ...defaults,
      category: 'UTILITY',
      components: [
        { text: 'Hi {{1}}! Your order *{{2}}* is on its way 📦', type: 'BODY' },
        { text: 'Example Coffee', type: 'FOOTER' },
        {
          buttons: [{ text: 'Track it', type: 'URL', url: 'https://example.com/orders/{{1}}' }],
          type: 'BUTTONS'
        }
      ],
      id: '1627019861106475',
      name: 'order_shipped'
    },
    {
      ...defaults,
      category: 'MARKETING',
      components: [
        { format: 'IMAGE', type: 'HEADER' },
        {
          text: '{{name}}, the coffee of the month is here ☕ Do you want to try it?',
          type: 'BODY'
        },
        {
          buttons: [
            { text: 'Yes, please', type: 'QUICK_REPLY' },
            { text: 'Stop promotions', type: 'QUICK_REPLY' }
          ],
          type: 'BUTTONS'
        }
      ],
      id: '1627019861106476',
      name: 'monthly_offer',
      parameter_format: 'NAMED'
    },
    {
      ...defaults,
      category: 'UTILITY',
      components: [
        { format: 'TEXT', text: 'Hello World', type: 'HEADER' },
        { text: 'Welcome and congratulations!! This message is a test.', type: 'BODY' },
        { text: 'WhatsApp Business Platform sample message', type: 'FOOTER' }
      ],
      id: '1627019861106477',
      name: 'hello_world'
    },
    {
      ...defaults,
      category: 'AUTHENTICATION',
      components: [
        { text: '*{{1}}* is your verification code.', type: 'BODY' },
        {
          buttons: [{ text: 'Copy code', type: 'URL', url: 'https://www.whatsapp.com/otp/{{1}}' }],
          type: 'BUTTONS'
        }
      ],
      id: '1627019861106478',
      name: 'login_code'
    },
    {
      ...defaults,
      category: 'MARKETING',
      components: [{ text: '{{1}}{{2}}', type: 'BODY' }],
      id: '1627019861106479',
      name: 'bad_example',
      rejected_reason: 'INVALID_FORMAT',
      status: 'REJECTED'
    }
  ]
}

const initialFlowJson = {
  screens: [
    { id: 'WELCOME', layout: { children: [], type: 'SingleColumnLayout' }, terminal: true }
  ],
  version: '7.3'
}

function createFlows(): Data[] {
  const defaults = {
    health_status: { can_send_message: 'AVAILABLE' },
    json_version: '7.3',
    preview: { expires_at: '2027-01-01T00:00:00+0000', preview_url: 'https://example.com/flow' },
    validation_errors: []
  }
  return [
    {
      ...defaults,
      categories: ['APPOINTMENT_BOOKING'],
      id: FLOW_ID,
      name: 'Appointments',
      status: 'DRAFT'
    },
    {
      ...defaults,
      categories: ['SURVEY'],
      id: '1534587230854322',
      name: 'Satisfaction survey',
      status: 'PUBLISHED'
    }
  ]
}

/** Drawn here because a real code would need a real phone number. */
function createQrImage(): string {
  const cells = Array.from({ length: 121 }, (_, index) => index).filter(
    (index) => (index * 7 + Math.floor(index / 11) * 5) % 3 === 0
  )
  const path = cells.map((index) => `M${(index % 11) + 1} ${Math.floor(index / 11) + 1}h1v1h-1z`)
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 13 13"><path fill="#fff" d="M0 0h13v13H0z"/><path d="${path.join('')}"/></svg>`
  )}`
}

/** A small copy of the Graph API in memory. The library calls it as if it were the real one. */
class Simulator {
  private readonly options: SimulatorOptions
  /** Reactive, so that the phone shows the templates that are created here. */
  readonly templates = shallowReactive(createTemplates())
  private flows = createFlows()
  private readonly flowJson = new Map<string, unknown>()
  private qrCodes: Data[] = [
    {
      code: '4O4YGZEG3RIVE1',
      deep_link_url: 'https://wa.me/message/4O4YGZEG3RIVE1',
      prefilled_message: 'I want to book a table'
    }
  ]
  private blocked: Data[] = []
  private readonly files = new Map<string, Blob>()
  private publicKey: string | undefined = undefined
  private settings: Data = { storage_configuration: { status: 'default' } }
  private profile: Data = {
    about: 'Open from 8:00 to 18:00',
    address: 'Bogotá, Colombia',
    description: 'Coffee and bread, every day.',
    email: 'hello@example.com',
    messaging_product: 'whatsapp',
    vertical: 'RESTAURANT',
    websites: ['https://example.com']
  }
  private phoneNumber: Data = {
    code_verification_status: 'VERIFIED',
    display_phone_number: '+1 555-078-3881',
    id: PHONE_NUMBER_ID,
    messaging_limit_tier: 'TIER_2K',
    name_status: 'APPROVED',
    quality_rating: 'GREEN',
    status: 'CONNECTED',
    verified_name: 'Example Coffee'
  }
  private apps: Data[] = [
    { whatsapp_business_api_data: { id: APP_ID, link: 'https://example.com', name: 'Example app' } }
  ]

  constructor(options: SimulatorOptions = {}) {
    this.options = options
  }

  readonly transport: Transport = async (request) => {
    await new Promise((resolve) => {
      setTimeout(resolve, this.options.latencyMs ?? 0)
    })
    switch (this.options.getFailure?.()) {
      case 'network': {
        throw new TypeError('Failed to fetch')
      }
      case 'timeout': {
        // Waits for the timeout of the library, which then reports it.
        return new Promise((_resolve, fail) => {
          request.signal?.addEventListener('abort', () => {
            fail(new DOMException('The operation timed out', 'TimeoutError'))
          })
        })
      }
      case 'invalidToken': {
        return reject(401, 190, 'Error validating access token: Session has expired')
      }
      case 'rateLimit': {
        return reject(400, 130_429, 'Rate limit hit', 'Cloud API message throughput was reached.')
      }
      case 'serverError': {
        return reject(500, 131_000, 'Something went wrong')
      }
      default: {
        return this.answer(request)
      }
    }
  }

  private emit(field: string, value: Data): void {
    this.options.onWebhook?.(createAccountWebhook(field, value), 2000)
  }

  private async answer(request: GraphRequest): Promise<Response> {
    const { url } = request
    if (url.hostname !== 'graph.facebook.com') {
      return this.download(url)
    }
    const [, , owner, resource = '', id] = url.pathname.split('/').map(decodeURIComponent)
    const route = `${request.method} ${resource}`
    const body = request.body.kind === 'json' ? asData(request.body.value) : {}

    if (owner === 'debug_token') {
      return Response.json({
        data: {
          app_id: APP_ID,
          application: 'Example app',
          expires_at: Math.floor(Date.now() / 1000) + 5_184_000,
          is_valid: true,
          scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'],
          type: 'SYSTEM_USER'
        }
      })
    }
    if (resource === 'access_token' || resource === 'access_tokens') {
      return Response.json({ access_token: 'SIMULATED_TOKEN', expires_in: 5_184_000 })
    }
    if (owner.startsWith('upload:')) {
      return Response.json({ h: '4::aW1hZ2UvcG5n:SIMULATED_HANDLE' })
    }

    switch (route) {
      case 'POST messages': {
        return this.receiveMessage(body)
      }
      case 'POST media': {
        return this.saveFile(request)
      }
      case 'POST uploads': {
        return Response.json({ id: 'upload:SIMULATED_SESSION' })
      }
      case 'GET message_templates': {
        const status = url.searchParams.get('status')?.toUpperCase()
        return page(
          this.templates.filter((item) => status === undefined || item['status'] === status),
          url
        )
      }
      case 'POST message_templates': {
        return this.createTemplate(body)
      }
      case 'DELETE message_templates': {
        return this.deleteTemplates(url)
      }
      case 'GET template_analytics': {
        return this.getAnalytics(url)
      }
      case 'GET flows': {
        return page(this.flows, url)
      }
      case 'POST flows': {
        return this.createFlow(body)
      }
      case 'GET assets':
      case 'POST assets':
      case 'POST publish':
      case 'POST deprecate': {
        return this.changeFlow(owner, resource, request)
      }
      case 'GET whatsapp_business_encryption': {
        return Response.json(
          this.publicKey === undefined
            ? {}
            : { business_public_key: this.publicKey, business_public_key_signature_status: 'VALID' }
        )
      }
      case 'POST whatsapp_business_encryption': {
        const entries = request.body.kind === 'form' ? request.body.entries : []
        this.publicKey = asText(entries.at(0)?.[1])
        return Response.json(success)
      }
      case 'GET phone_numbers': {
        return page([this.phoneNumber], url)
      }
      case 'GET settings': {
        return Response.json(this.settings)
      }
      case 'POST settings': {
        this.settings = { ...this.settings, ...body }
        return Response.json(success)
      }
      case 'GET whatsapp_business_profile': {
        return Response.json({ data: [this.profile] })
      }
      case 'POST whatsapp_business_profile': {
        this.profile = { ...this.profile, ...body }
        return Response.json(success)
      }
      case 'GET block_users': {
        return page(this.blocked, url)
      }
      case 'POST block_users':
      case 'DELETE block_users': {
        return this.changeBlockedUsers(request.method, asList(body['block_users']).map(asData))
      }
      case 'GET message_qrdls': {
        return id === undefined
          ? page(this.qrCodes, url)
          : Response.json({ data: this.qrCodes.filter((item) => item['code'] === id) })
      }
      case 'POST message_qrdls': {
        return this.saveQrCode(body)
      }
      case 'DELETE message_qrdls': {
        if (this.options.isDraft !== true && !this.qrCodes.some((item) => item['code'] === id)) {
          return missing(id)
        }
        this.qrCodes = this.qrCodes.filter((item) => item['code'] !== id)
        return Response.json(success)
      }
      case 'GET subscribed_apps': {
        return Response.json({ data: this.apps })
      }
      case 'POST subscribed_apps':
      case 'DELETE subscribed_apps': {
        this.apps =
          request.method === 'DELETE'
            ? []
            : [
                {
                  ...(body['override_callback_uri'] === undefined
                    ? {}
                    : { override_callback_uri: body['override_callback_uri'] }),
                  whatsapp_business_api_data: { id: APP_ID, name: 'Example app' }
                }
              ]
        return Response.json(success)
      }
      case 'POST request_code':
      case 'POST verify_code': {
        return Response.json(success)
      }
      case 'POST register':
      case 'POST deregister': {
        this.phoneNumber = {
          ...this.phoneNumber,
          status: resource === 'register' ? 'CONNECTED' : 'DISCONNECTED'
        }
        return Response.json(success)
      }
      default: {
        return this.answerObject(owner, request, body)
      }
    }
  }

  /** The endpoints that only have an ID, which can be of anything. */
  private answerObject(id: string, request: GraphRequest, body: Data): Response {
    const fields = request.url.searchParams.get('fields')?.split(',')
    const isRead = request.method === 'GET'

    if (id === BUSINESS_ACCOUNT_ID) {
      return Response.json({ id })
    }
    if (id === PHONE_NUMBER_ID) {
      if (isRead) {
        return Response.json(select(this.phoneNumber, fields))
      }
      const name = asText(body['new_display_name'])
      if (name !== undefined) {
        this.phoneNumber = {
          ...this.phoneNumber,
          new_display_name: name,
          new_name_status: 'APPROVED'
        }
        this.emit('phone_number_name_update', {
          decision: 'APPROVED',
          display_phone_number: '15550783881',
          requested_verified_name: name
        })
      }
      return Response.json(success)
    }

    const template = this.templates.find((item) => item['id'] === id)
    if (template !== undefined) {
      if (isRead) {
        return Response.json(select(template, fields))
      }
      Object.assign(template, body, { status: 'PENDING' })
      this.review(template)
      return Response.json(success)
    }

    const flow = this.flows.find((item) => item['id'] === id)
    if (flow !== undefined) {
      if (isRead) {
        return Response.json(select(flow, fields))
      }
      if (request.method === 'DELETE') {
        if (flow['status'] !== 'DRAFT') {
          return reject(400, 100, 'Invalid parameter', 'Only drafts can be deleted.')
        }
        this.flows = this.flows.filter((item) => item !== flow)
      } else {
        Object.assign(flow, body)
      }
      return Response.json(success)
    }

    if (id === MEDIA_ID || this.files.has(id) || this.options.isDraft === true) {
      const file = this.files.get(id)
      if (request.method === 'DELETE') {
        this.files.delete(id)
      }
      return Response.json(
        isRead
          ? {
              file_size: file?.size ?? 24_576,
              id,
              messaging_product: 'whatsapp',
              mime_type: file?.type ?? 'image/png',
              sha256: 'SIMULATED_HASH',
              url: `https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=${id}`
            }
          : success
      )
    }
    return missing(id)
  }

  private async download(url: URL): Promise<Response> {
    if (url.pathname.startsWith('/flow/')) {
      return Response.json(this.flowJson.get(url.pathname.slice(6)) ?? initialFlowJson)
    }
    const file = this.files.get(url.searchParams.get('mid') ?? '')
    if (file !== undefined || this.options.isDraft === true) {
      return new Response(file ?? new Blob([], { type: 'image/png' }))
    }
    return globalThis.fetch(toPreviewUrl(IMAGE))
  }

  private receiveMessage(body: Data): Response {
    if (body['status'] === 'read') {
      return Response.json(success)
    }
    const problem = this.options.isDraft === true ? undefined : this.checkTemplate(body)
    if (problem !== undefined) {
      return problem
    }

    const messageId = createMessageId()
    const deliveryError = deliveryErrors[this.options.getFailure?.() ?? 'none']
    if (deliveryError === undefined) {
      for (const [index, status] of ['sent', 'delivered', 'read'].entries()) {
        this.options.onWebhook?.(createStatusWebhook(messageId, status), 500 + index * 900)
      }
    } else {
      this.options.onWebhook?.(createStatusWebhook(messageId, 'failed', [deliveryError]), 900)
    }

    const userId = asText(body['recipient'])
    return Response.json({
      contacts: [
        userId === undefined
          ? { input: body['to'], wa_id: body['to'] ?? USER_PHONE }
          : { input: userId, user_id: userId }
      ],
      messages: [
        { id: messageId, ...(body['type'] === 'template' ? { message_status: 'accepted' } : {}) }
      ],
      messaging_product: 'whatsapp'
    })
  }

  private checkTemplate(body: Data): Response | undefined {
    if (body['type'] !== 'template') {
      return undefined
    }
    const message = asData(body['template'])
    const template = this.templates.find(
      (item) =>
        item['name'] === message['name'] &&
        item['language'] === asData(message['language'])['code'] &&
        item['status'] === 'APPROVED'
    )
    if (template === undefined) {
      return reject(
        404,
        132_001,
        'Template name does not exist in the translation',
        'There is no approved template with this name and language.'
      )
    }
    const expected = getVariables(asText(getComponent(template, 'BODY')?.['text'])).length
    const actual = asList(getComponent(message, 'BODY')?.['parameters']).length
    return expected === actual
      ? undefined
      : reject(
          400,
          132_000,
          'Number of parameters does not match the expected number of params',
          `The body has ${actual} parameters, and the template expects ${expected}.`
        )
  }

  private saveFile({ body }: GraphRequest): Response {
    const entries = body.kind === 'form' ? body.entries : []
    const file = entries.map(([, value]) => value).find((value) => value instanceof Blob)
    const id = createId()
    if (file !== undefined) {
      this.files.set(id, file)
    }
    return Response.json({ id })
  }

  /** Approves a template a moment later, as Meta does in minutes or hours. */
  private review(template: Data): void {
    if (this.options.isDraft === true) {
      return
    }
    setTimeout(() => {
      template['status'] = 'APPROVED'
    }, 2000)
    this.emit('message_template_status_update', {
      event: 'APPROVED',
      message_template_category: template['category'],
      message_template_id: Number(template['id']),
      message_template_language: template['language'],
      message_template_name: template['name'],
      reason: 'NONE'
    })
  }

  private createTemplate(body: Data): Response {
    const isRepeated = this.templates.some(
      (item) => item['name'] === body['name'] && item['language'] === body['language']
    )
    if (isRepeated && this.options.isDraft !== true) {
      return reject(
        400,
        100,
        'Invalid parameter',
        'The account already has a template with this name and language.'
      )
    }
    const template: Data = { ...body, id: createId(), status: 'PENDING' }
    this.templates.unshift(template)
    this.review(template)
    const { category, id, status } = template
    return Response.json({ category, id, status })
  }

  private deleteTemplates({ searchParams }: URL): Response {
    const name = searchParams.get('name')
    const ids = searchParams.get('hsm_ids')?.slice(1, -1).split(',') ?? []
    const selected = this.templates.filter(
      (item) => item['name'] === name || ids.includes(String(item['id']))
    )
    if (selected.length === 0 && this.options.isDraft !== true) {
      return missing(name ?? ids.join(', '))
    }
    for (const template of selected) {
      this.templates.splice(this.templates.indexOf(template), 1)
    }
    return Response.json(success)
  }

  private getAnalytics({ searchParams }: URL): Response {
    const ids = searchParams.get('template_ids')?.slice(1, -1).split(',') ?? []
    const start = Date.parse(searchParams.get('start') ?? '') / 1000 || 1_793_491_200
    const points = ids.flatMap((id) =>
      [0, 1, 2, 3, 4].map((day) => ({
        clicked: [{ button_content: 'Track it', count: 12 + day * 3, type: 'url_button' }],
        delivered: 118 + day * 9,
        end: start + (day + 1) * 86_400,
        read: 96 + day * 8,
        sent: 120 + day * 10,
        start: start + day * 86_400,
        template_id: id
      }))
    )
    return Response.json({ data: [{ data_points: points, granularity: 'DAILY' }] })
  }

  private createFlow(body: Data): Response {
    const flow = {
      categories: body['categories'],
      id: createId(),
      json_version: '7.3',
      name: body['name'],
      status: body['publish'] === true ? 'PUBLISHED' : 'DRAFT',
      validation_errors: []
    }
    this.flows.unshift(flow)
    const json = asText(body['flow_json'])
    if (json !== undefined) {
      this.flowJson.set(flow.id, JSON.parse(json))
    }
    return Response.json({ id: flow.id, success: true, validation_errors: [] })
  }

  private async changeFlow(
    id: string,
    action: string,
    { body, method }: GraphRequest
  ): Promise<Response> {
    const flow =
      this.flows.find((item) => item['id'] === id) ??
      (this.options.isDraft === true ? this.flows[0] : undefined)
    if (flow === undefined) {
      return missing(id)
    }
    if (action === 'assets') {
      if (method === 'GET') {
        const url = `https://mmg.whatsapp.net/flow/${id}`
        return Response.json({
          data: [{ asset_type: 'FLOW_JSON', download_url: url, name: 'flow.json' }]
        })
      }
      const entries = body.kind === 'form' ? body.entries : []
      const file = entries.map(([, value]) => value).find((value) => value instanceof Blob)
      this.flowJson.set(id, JSON.parse((await file?.text()) ?? '{}'))
      return Response.json({ success: true, validation_errors: [] })
    }

    const isPublish = action === 'publish'
    const previous = String(flow['status'])
    if (previous !== (isPublish ? 'DRAFT' : 'PUBLISHED') && this.options.isDraft !== true) {
      return reject(
        400,
        100,
        'Invalid parameter',
        `A Flow with the status ${previous} does not allow this.`
      )
    }
    flow['status'] = isPublish ? 'PUBLISHED' : 'DEPRECATED'
    this.emit('flows', {
      event: 'FLOW_STATUS_CHANGE',
      flow_id: id,
      message: `Flow ${String(flow['name'])} changed its status`,
      new_status: flow['status'],
      old_status: previous
    })
    return Response.json(success)
  }

  private changeBlockedUsers(method: string, users: Data[]): Response {
    const changed = users.map((user) => {
      const userId = asText(user['user_id'])
      return userId === undefined
        ? { input: user['user'], user_id: USER_ID, wa_id: user['user'] }
        : { input: userId, user_id: userId }
    })
    const ids = new Set(changed.map((user) => user.user_id))
    this.blocked = this.blocked.filter((user) => !ids.has(String(user['user_id'])))
    if (method === 'POST') {
      this.blocked.push(...changed)
    }
    const key = method === 'POST' ? 'added_users' : 'removed_users'
    return Response.json({ block_users: { [key]: changed }, messaging_product: 'whatsapp' })
  }

  private saveQrCode(body: Data): Response {
    const code = asText(body['code'])
    const existing = this.qrCodes.find((item) => item['code'] === code)
    if (existing !== undefined) {
      existing['prefilled_message'] = body['prefilled_message']
      return Response.json(existing)
    }
    if (code !== undefined && this.options.isDraft !== true) {
      return missing(code)
    }
    const newCode = Math.random().toString(36).slice(2, 12).toUpperCase().padEnd(10, 'X')
    const qrCode: Data = {
      code: newCode,
      deep_link_url: `https://wa.me/message/${newCode}`,
      prefilled_message: body['prefilled_message'],
      ...(body['generate_qr_image'] === undefined ? {} : { qr_image_url: createQrImage() })
    }
    this.qrCodes.unshift(qrCode)
    return Response.json(qrCode)
  }
}

export { failures, Simulator }
export type { Failure }
