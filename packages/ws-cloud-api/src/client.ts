import type { WhatsAppClientOptions } from './core/config'
import type { ApiRequest, AsyncResult } from './core/http'

import { HttpClient } from './core/http'
import { AccountResource } from './resources/account'
import { BlockedUsersResource } from './resources/blocked-users'
import { FlowsResource } from './resources/flows'
import { MediaResource } from './resources/media'
import { MessagesResource } from './resources/messages'
import { PhoneNumbersResource } from './resources/phone-numbers'
import { ProfileResource } from './resources/profile'
import { QrCodesResource } from './resources/qr-codes'
import { TemplatesResource } from './resources/templates'
import { TokensResource } from './resources/tokens'
import { UploadsResource } from './resources/uploads'
import { WebhooksResource } from './resources/webhooks'

/**
 * Client for the WhatsApp Cloud API. Its methods return a `Result` instead of throwing.
 *
 * @example
 * const whatsapp = new WhatsAppClient({ token, phoneNumberId })
 * const result = await whatsapp.messages.sendText({ to: '573001234567', text: 'Hello!' })
 */
class WhatsAppClient {
  readonly account: AccountResource
  readonly messages: MessagesResource
  readonly media: MediaResource
  readonly flows: FlowsResource
  readonly phoneNumbers: PhoneNumbersResource
  readonly profile: ProfileResource
  readonly blockedUsers: BlockedUsersResource
  readonly qrCodes: QrCodesResource
  readonly webhooks: WebhooksResource
  readonly templates: TemplatesResource
  readonly tokens: TokensResource
  readonly uploads: UploadsResource
  private readonly options: WhatsAppClientOptions
  private readonly http: HttpClient

  /** Throws a `TypeError` when `apiVersion` is not valid. */
  constructor(options: WhatsAppClientOptions) {
    this.options = options
    this.http = new HttpClient(options)
    this.account = new AccountResource(this.http)
    this.media = new MediaResource(this.http)
    this.messages = new MessagesResource(this.http, this.media)
    this.templates = new TemplatesResource(this.http)
    this.tokens = new TokensResource(this.http)
    this.uploads = new UploadsResource(this.http)
    this.flows = new FlowsResource(this.http)
    this.phoneNumbers = new PhoneNumbersResource(this.http)
    this.profile = new ProfileResource(this.http)
    this.blockedUsers = new BlockedUsersResource(this.http)
    this.qrCodes = new QrCodesResource(this.http)
    this.webhooks = new WebhooksResource(this.http)
  }

  /**
   * Creates a client from `WS_TOKEN`, `WS_PHONE_NUMBER_ID`, `WS_BUSINESS_ID`, `WS_APP_ID`,
   * `WS_APP_SECRET` and `WS_CA_VERSION`. The options take precedence. Throws when there is no token.
   */
  static fromEnv(options: Partial<WhatsAppClientOptions> = {}): WhatsAppClient {
    const { env } = process
    const token = options.token ?? env['WS_TOKEN']
    if (token === undefined || token === '') {
      throw new Error('Set the WS_TOKEN environment variable or pass the "token" option')
    }
    return new WhatsAppClient({
      ...options,
      appId: options.appId ?? env['WS_APP_ID'],
      appSecret: options.appSecret ?? env['WS_APP_SECRET'],
      apiVersion: options.apiVersion ?? (env['WS_CA_VERSION'] || undefined),
      businessAccountId: options.businessAccountId ?? env['WS_BUSINESS_ID'],
      phoneNumberId: options.phoneNumberId ?? env['WS_PHONE_NUMBER_ID'],
      token
    })
  }

  /** Returns a client with the same options for another phone number. */
  phone(phoneNumberId: string): WhatsAppClient {
    return new WhatsAppClient({ ...this.options, phoneNumberId })
  }

  /**
   * Calls an endpoint that the library does not cover yet, with the same authentication, errors and
   * retries. The type of the response is not checked at runtime.
   *
   * @example
   * await whatsapp.request<{ verified_name: string }>({ method: 'GET', path: `/${phoneNumberId}` })
   */
  async request<T = unknown>(request: ApiRequest): AsyncResult<T> {
    const result = await this.http.json<T>(request)
    return result.map(({ data }) => data)
  }
}

export { WhatsAppClient }
