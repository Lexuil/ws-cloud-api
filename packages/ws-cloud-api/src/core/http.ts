import type { Result } from 'neverthrow'

import { err, ok } from 'neverthrow'

import type { RequestInfo, ResponseInfo, SchemaName, WhatsAppClientOptions } from './config'
import type { ApiError, ConfigError, WhatsAppError } from './errors'

import { API_ORIGIN, DEFAULT_API_VERSION, DEFAULT_TIMEOUT_MS, normalizeApiVersion } from './config'
import { classifyError } from './errors'
import { asNumber, asRecord, asString, isRecord } from './guards'
import { hmacSha256 } from './hmac'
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
  /** Sent as JSON, unless it is a `FormData`, a `URLSearchParams` or a `Blob`. */
  body?: object
}

interface HttpRequest extends ApiRequest {
  /**
   * - `client`: the token of the client, or the one in `token`. This is the default.
   * - `upload`: the same, with the scheme that the Resumable Upload API needs.
   * - `app`: the app ID and secret.
   * - `none`: no token.
   */
  auth?: 'client' | 'upload' | 'app' | 'none'
  token?: string
  headers?: Record<string, string>
  /** Tells whether an error response has a result too, as when only some items failed. */
  hasResult?: (body: unknown) => boolean
}

interface Credentials {
  authorization?: string
  proof?: string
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

  get appId(): Result<string, ConfigError> {
    return this.requireOption('appId')
  }

  get appSecret(): Result<string, ConfigError> {
    return this.requireOption('appSecret')
  }

  async resolveToken(): Promise<Result<string, ConfigError>> {
    const { token } = this.options
    try {
      const value = typeof token === 'function' ? await token() : token
      return value ? ok(value) : err({ code: 'CONFIG_ERROR', message: 'The access token is empty' })
    } catch (error: unknown) {
      return err({ cause: error, code: 'CONFIG_ERROR', message: 'The "token" function failed' })
    }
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
  async json<T = unknown>(request: HttpRequest): AsyncResult<HttpResponse<T>> {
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

  /** Calls an endpoint that only tells whether it worked. */
  async command(request: HttpRequest): AsyncResult<void> {
    const result = await this.json<{ success?: unknown }>(request)
    return result.andThen(({ data, status }) =>
      data.success === false
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta answered that the operation did not succeed',
            status
          })
        : ok()
    )
  }

  /** Downloads a file from a URL returned by Meta. */
  async blob(
    url: string,
    options: RequestOptions & Pick<HttpRequest, 'auth'>
  ): AsyncResult<HttpResponse<Blob>> {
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

  /** Repeats an operation as many times as the client allows. */
  async retry<T>(
    isRetryable: (error: WhatsAppError) => boolean,
    signal: AbortSignal | undefined,
    run: (attempt: number) => AsyncResult<T>
  ): AsyncResult<T> {
    const attempts = 1 + Math.max(0, this.options.retry?.attempts ?? 0)
    const baseDelayMs = this.options.retry?.baseDelayMs ?? DEFAULT_RETRY_DELAY_MS

    for (let attempt = 1; ; attempt += 1) {
      const result = await run(attempt)
      if (result.isOk() || attempt >= attempts || !isRetryable(result.error)) {
        return result
      }
      // Up to 25% extra, so that parallel requests do not retry at the same moment.
      await wait(baseDelayMs * 2 ** (attempt - 1) * (1 + Math.random() / 4), signal)
    }
  }

  private requireOption(
    name: 'phoneNumberId' | 'businessAccountId' | 'appId' | 'appSecret'
  ): Result<string, ConfigError> {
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
    request: HttpRequest,
    read: (response: Response) => AsyncResult<T>
  ): AsyncResult<T> {
    return this.retry(
      (error) => canRetry(error, request.method),
      request.signal,
      async (attempt) => this.attempt(url, request, attempt, read)
    )
  }

  private async attempt<T>(
    url: URL,
    request: HttpRequest,
    attempt: number,
    read: (response: Response) => AsyncResult<T>
  ): AsyncResult<T> {
    const credentials = await this.resolveCredentials(request)
    if (credentials.isErr()) {
      return err(credentials.error)
    }
    const { authorization, proof } = credentials.value
    if (proof !== undefined && url.origin === API_ORIGIN) {
      url.searchParams.set('appsecret_proof', proof)
    }

    const timeout = AbortSignal.timeout(
      request.timeoutMs ?? this.options.timeoutMs ?? DEFAULT_TIMEOUT_MS
    )
    const { body } = request
    const rawBody =
      body instanceof FormData || body instanceof URLSearchParams || body instanceof Blob
        ? body
        : undefined
    const headers: Record<string, string> = { ...request.headers }
    if (authorization !== undefined) {
      headers['Authorization'] = authorization
    }
    if (body !== undefined && rawBody === undefined) {
      headers['Content-Type'] = 'application/json'
    }

    // The query of a path can contain secrets.
    const [path] = request.path.split('?')
    const info: RequestInfo = { attempt, method: request.method, path }
    const startedAt = performance.now()
    let status: number | undefined = undefined

    notify(this.options.onRequest, info)
    try {
      const response = await (this.options.fetch ?? globalThis.fetch)(url, {
        body: rawBody ?? JSON.stringify(body),
        headers,
        method: request.method,
        signal: request.signal === undefined ? timeout : AbortSignal.any([request.signal, timeout])
      })
      status = response.status

      // Awaited here so that a connection lost while reading the body is handled below.
      const isAccepted =
        response.ok || request.hasResult?.(await readJson(response.clone())) === true
      return isAccepted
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

  private async resolveCredentials(
    request: HttpRequest
  ): Promise<Result<Credentials, ConfigError>> {
    const { auth = 'client' } = request
    if (auth === 'none') {
      return ok({})
    }
    if (auth === 'app') {
      return this.appId.andThen((appId) =>
        this.appSecret.map((appSecret) => ({ authorization: `Bearer ${appId}|${appSecret}` }))
      )
    }

    const token = request.token === undefined ? await this.resolveToken() : ok(request.token)
    if (token.isErr()) {
      return err(token.error)
    }
    const { appSecret } = this.options
    try {
      return ok({
        authorization: `${auth === 'upload' ? 'OAuth' : 'Bearer'} ${token.value}`,
        proof: appSecret ? await hmacSha256(appSecret, token.value) : undefined
      })
    } catch (error: unknown) {
      return err({
        cause: error,
        code: 'CONFIG_ERROR',
        message: 'Could not use "appSecret" to sign the request'
      })
    }
  }
}

export { HttpClient }
export type { ApiRequest, AsyncResult, HttpResponse, RequestOptions }
