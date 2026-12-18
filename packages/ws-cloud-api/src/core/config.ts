import type { StandardSchemaV1 } from './standard-schema'

const API_ORIGIN = 'https://graph.facebook.com'
const DEFAULT_API_VERSION = 'v26.0'
const DEFAULT_TIMEOUT_MS = 30_000

/** A fixed token, or a function called before each request so the token can be rotated. */
type TokenSource = string | (() => string | Promise<string>)

/**
 * Operations that can be validated before they are sent. Interactive messages use their own type,
 * such as `messages.interactive.button`.
 */
type SchemaName =
  | `messages.${string}`
  | 'flows.create'
  | 'flows.update'
  | 'phoneNumbers.updateAutomation'
  | 'profile.update'
  | 'qrCodes.save'
  | 'templates.create'
  | 'templates.createFromLibrary'
  | 'templates.edit'

type Schemas = Partial<Record<SchemaName, StandardSchemaV1>>

interface RetryOptions {
  /** Extra attempts after the first one. */
  attempts: number
  /** Wait before the first retry. It doubles on each attempt. Defaults to 1000. */
  baseDelayMs?: number
}

/** Contains no tokens, query parameters, phone numbers or message contents. */
interface RequestInfo {
  method: string
  /** Path without the version, such as `/106540352242922/messages`. */
  path: string
  /** Starts at 1. */
  attempt: number
}

interface ResponseInfo extends RequestInfo {
  durationMs: number
  /** Missing when there was no response. */
  status?: number
}

interface WhatsAppClientOptions {
  token: TokenSource
  /** Needed for everything that belongs to a phone number, such as messages and media. */
  phoneNumberId?: string
  /** WhatsApp Business Account ID. Needed to manage templates, Flows and subscriptions. */
  businessAccountId?: string
  /** Meta app ID. Needed to upload template examples and to manage tokens. */
  appId?: string
  /**
   * Meta app secret. Needed to manage tokens. When it is set, requests include an `appsecret_proof`,
   * so the access token must belong to the same app. Never use it in a browser.
   *
   * @see https://developers.facebook.com/docs/graph-api/guides/secure-requests
   */
  appSecret?: string
  /** Graph API version, such as `v26.0`. Defaults to `v26.0`. */
  apiVersion?: string
  /** Defaults to 30 seconds. Media transfers use 2 minutes unless you set it per call. */
  timeoutMs?: number
  /**
   * Automatic retries, off by default. Reads are retried after any temporary failure. Everything
   * else is retried only when Meta rejected it for exceeding a rate limit, so that a message is
   * never sent twice.
   */
  retry?: RetryOptions
  /** Schemas to validate requests with, from any library that supports Standard Schema. */
  schemas?: Schemas
  onRequest?: (info: RequestInfo) => void
  onResponse?: (info: ResponseInfo) => void
  /** Replaces the global `fetch`, for example in tests or to use a proxy. */
  fetch?: typeof globalThis.fetch
}

function normalizeApiVersion(version: string): string {
  const match = /^v?(\d+\.\d+)$/.exec(version.trim())
  if (match === null) {
    throw new TypeError(`Invalid API version "${version}". Expected a value such as "v26.0".`)
  }
  return `v${match[1]}`
}

export { API_ORIGIN, DEFAULT_API_VERSION, DEFAULT_TIMEOUT_MS, normalizeApiVersion }
export type {
  RequestInfo,
  ResponseInfo,
  RetryOptions,
  SchemaName,
  Schemas,
  TokenSource,
  WhatsAppClientOptions
}
