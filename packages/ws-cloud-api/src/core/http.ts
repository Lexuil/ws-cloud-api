import type { Result } from 'neverthrow'

import { err, ok } from 'neverthrow'

import type { RequestInfo, ResponseInfo, SchemaName, WhatsAppClientOptions } from './config'
import type { ApiError, ConfigError, WhatsAppError } from './errors'

import { API_ORIGIN, DEFAULT_API_VERSION, DEFAULT_TIMEOUT_MS, normalizeApiVersion } from './config'
import { classifyError } from './errors'
import { asNumber, asRecord, asString, isRecord } from './guards'
import { validate } from './validation'

const DEFAULT_RETRY_DELAY_MS = 1000

interface RequestOptions {
  /** Cancels the request. */
  signal?: AbortSignal
  /** Overrides the timeout of the client. */
  timeoutMs?: number
}

type QueryValue = string | number | boolean | undefined

interface ApiRequest extends RequestOptions {
  method: 'GET' | 'POST' | 'DELETE'
  /** Path after the version, such as `/106540352242922/messages`. */
  path: string
  query?: Record<string, QueryValue>
  /** Sent as JSON, unless it is a `FormData`. */
  body?: object
}

interface HttpResponse<T> {
  status: number
  data: T
}

type AsyncResult<T> = Promise<Result<T, WhatsAppError>>

function toApiError(status: number, body: unknown): ApiError {
  const error = asRecord(asRecord(body)['error'])
  const metaCode = asNumber(error['code'])
  const { category, retryable } = classifyError(metaCode, status)

  return {
    category,
    code: 'API_ERROR',
    details: asString(asRecord(error['error_data'])['details']),
    fbtraceId: asString(error['fbtrace_id']),
    message: asString(error['message']) ?? `Meta answered with HTTP status ${status}`,
    metaCode,
    metaSubcode: asNumber(error['error_subcode']),
    retryable,
    status
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  try {
    return JSON.parse(text) as unknown
  } catch {
    return undefined
  }
}

/** Waits before a retry. Resolves early when the caller aborts. */
async function wait(delayMs: number, signal: AbortSignal | undefined): Promise<void> {
  await new Promise<void>((resolve) => {
    const finish = (): void => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', finish)
      resolve()
    }
    const timer = setTimeout(finish, delayMs)
    signal?.addEventListener('abort', finish)
    if (signal?.aborted === true) {
      finish()
    }
  })
}

function canRetry(error: WhatsAppError, method: ApiRequest['method']): boolean {
  if (error.code === 'API_ERROR') {
    return error.retryable && (method === 'GET' || error.category === 'rate_limit')
  }
  return method === 'GET' && (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT')
}

function notify<T>(hook: ((info: T) => void) | undefined, info: T): void {
  try {
    hook?.(info)
  } catch {
    // A broken hook must not make a message that was sent look like a failure.
  }
}

/** Shared by all resources: authentication, errors, timeouts, retries and validation. */
class HttpClient {
  private readonly options: WhatsAppClientOptions
  private readonly baseUrl: string

  constructor(options: WhatsAppClientOptions) {
    this.options = options
    this.baseUrl = `${API_ORIGIN}/${normalizeApiVersion(options.apiVersion ?? DEFAULT_API_VERSION)}`
  }

  get phoneNumberId(): Result<string, ConfigError> {
    return this.requireOption('phoneNumberId')
  }

  get businessAccountId(): Result<string, ConfigError> {
    return this.requireOption('businessAccountId')
  }

  /** Checks a body with the schema configured for the operation, if there is one. */
  async validate(name: SchemaName, body: object): AsyncResult<void> {
    const schema = this.options.schemas?.[name]
    if (schema === undefined) {
      return ok()
    }
    const result = await validate(schema, body)
    // The output is ignored on purpose: schemas can strip fields that Meta added recently.
    return result.map(() => undefined)
  }

  /** Calls an endpoint and returns its JSON object. The type is not checked at runtime. */
  async json<T = unknown>(request: ApiRequest): AsyncResult<HttpResponse<T>> {
    const url = new URL(`${this.baseUrl}/${request.path.replace(/^\/+/, '')}`)
    for (const [key, value] of Object.entries(request.query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value))
      }
    }

    return this.execute(url, request, async (response) => {
      const data = await readJson(response)
      if (!isRecord(data)) {
        return err({
          code: 'INVALID_RESPONSE',
          message: 'Meta answered with something other than a JSON object',
          status: response.status
        })
      }
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Resources check what they need.
      return ok({ data: data as T, status: response.status })
    })
  }

  /** Downloads a file from a URL returned by Meta. */
  async blob(url: string, options: RequestOptions): AsyncResult<HttpResponse<Blob>> {
    const parsed = URL.canParse(url) ? new URL(url) : undefined
    if (parsed?.protocol !== 'https:') {
      return err({
        code: 'INVALID_RESPONSE',
        message: 'Meta returned a media URL that is not valid',
        status: 200
      })
    }

    return this.execute(parsed, { ...options, method: 'GET', path: '/(media)' }, async (response) =>
      ok({ data: await response.blob(), status: response.status })
    )
  }

  private requireOption(name: 'phoneNumberId' | 'businessAccountId'): Result<string, ConfigError> {
    const value = this.options[name]
    return value === undefined || value === ''
      ? err({
          code: 'CONFIG_ERROR',
          message: `This operation needs "${name}" in the client options`
        })
      : ok(value)
  }

  private async execute<T>(
    url: URL,
    request: ApiRequest,
    read: (response: Response) => AsyncResult<T>
  ): AsyncResult<T> {
    const attempts = 1 + Math.max(0, this.options.retry?.attempts ?? 0)
    const baseDelayMs = this.options.retry?.baseDelayMs ?? DEFAULT_RETRY_DELAY_MS

    for (let attempt = 1; ; attempt += 1) {
      const result = await this.attempt(url, request, attempt, read)
      if (result.isOk() || attempt >= attempts || !canRetry(result.error, request.method)) {
        return result
      }
      // Up to 25% extra, so that parallel requests do not retry at the same moment.
      await wait(baseDelayMs * 2 ** (attempt - 1) * (1 + Math.random() / 4), request.signal)
    }
  }

  private async attempt<T>(
    url: URL,
    request: ApiRequest,
    attempt: number,
    read: (response: Response) => AsyncResult<T>
  ): AsyncResult<T> {
    const token = await this.resolveToken()
    if (token.isErr()) {
      return err(token.error)
    }

    const timeout = AbortSignal.timeout(
      request.timeoutMs ?? this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    )
    const form = request.body instanceof FormData ? request.body : undefined
    const headers: Record<string, string> = { Authorization: `Bearer ${token.value}` }
    if (request.body !== undefined && form === undefined) {
      headers['Content-Type'] = 'application/json'
    }

    const info: RequestInfo = { attempt, method: request.method, path: request.path }
    const startedAt = performance.now()
    let status: number | undefined = undefined

    notify(this.options.onRequest, info)
    try {
      const response = await (this.options.fetch ?? globalThis.fetch)(url, {
        body: form ?? JSON.stringify(request.body),
        headers,
        method: request.method,
        signal: request.signal === undefined ? timeout : AbortSignal.any([request.signal, timeout])
      })
      status = response.status

      // Awaited here so that a connection lost while reading the body is handled below.
      return response.ok
        ? await read(response)
        : err(toApiError(response.status, await readJson(response)))
    } catch (error: unknown) {
      if (request.signal?.aborted === true) {
        return err({ code: 'ABORTED', message: 'The request was aborted' })
      }
      if (timeout.aborted) {
        return err({ code: 'TIMEOUT', message: 'Meta did not answer in time' })
      }
      return err({ cause: error, code: 'NETWORK_ERROR', message: 'Could not connect to Meta' })
    } finally {
      const response: ResponseInfo = {
        ...info,
        durationMs: Math.round(performance.now() - startedAt),
        status
      }
      notify(this.options.onResponse, response)
    }
  }

  private async resolveToken(): Promise<Result<string, ConfigError>> {
    const { token } = this.options
    try {
      const value = typeof token === 'function' ? await token() : token
      return value ? ok(value) : err({ code: 'CONFIG_ERROR', message: 'The access token is empty' })
    } catch (error: unknown) {
      return err({ cause: error, code: 'CONFIG_ERROR', message: 'The "token" function failed' })
    }
  }
}

export { HttpClient }
export type { ApiRequest, AsyncResult, HttpResponse, RequestOptions }
