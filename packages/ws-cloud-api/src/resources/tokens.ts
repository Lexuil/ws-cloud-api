import type { Result } from 'neverthrow'

import { err, ok } from 'neverthrow'

import type { InvalidResponseError } from '@/core/errors'
import type { AsyncResult, HttpClient, HttpResponse, RequestOptions } from '@/core/http'

import { asDate, asNumber, asRecord, asRecords, asString, isRecord } from '@/core/guards'

interface TokenInfo {
  isValid: boolean
  /** Why the token is not valid. */
  error?: { metaCode?: number; metaSubcode?: number; message?: string }
  /** Such as `SYSTEM_USER` or `USER`. */
  type?: string
  appId?: string
  application?: string
  /** The user, or system user, that the token belongs to. */
  userId?: string
  issuedAt?: Date
  /** Missing when the token never expires. */
  expiresAt?: Date
  /** When the app loses access to the data of the user. Missing when it never does. */
  dataAccessExpiresAt?: Date
  scopes: string[]
  /** A scope without `targetIds` applies to everything. */
  granularScopes: { scope: string; targetIds?: string[] }[]
}

interface NewToken {
  token: string
  /** Missing when the token never expires. */
  expiresAt?: Date
}

interface ExchangeTokenInput {
  /** Defaults to the token of the client. It must still be valid. */
  token?: string
  /** Set it for tokens of system users that expire. */
  isSystemUser?: boolean
}

interface CreateSystemUserTokenInput {
  systemUserId: string
  /** Such as `whatsapp_business_messaging`. */
  scopes: string[]
  /** Token of an administrator of the same business. Defaults to the token of the client. */
  token?: string
  /** Create a token that never expires. By default it expires in 60 days, as Meta recommends. */
  neverExpires?: boolean
}

/** Meta uses 0 for dates that never arrive. */
function asExpiration(value: unknown): Date | undefined {
  return asNumber(value) === 0 ? undefined : asDate(value)
}

function asStrings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.map(asString).filter((item): item is string => item !== undefined)
    : []
}

function parseTokenInfo({
  data: body,
  status
}: HttpResponse<{ data?: unknown }>): Result<TokenInfo, InvalidResponseError> {
  const data = asRecord(body.data)
  const isValid = data['is_valid']
  if (typeof isValid !== 'boolean') {
    return err({
      code: 'INVALID_RESPONSE',
      message: 'Meta did not return the state of the token',
      status
    })
  }

  const error = data['error']
  return ok({
    appId: asString(data['app_id']),
    application: asString(data['application']),
    dataAccessExpiresAt: asExpiration(data['data_access_expires_at']),
    error: isRecord(error)
      ? {
          message: asString(error['message']),
          metaCode: asNumber(error['code']),
          metaSubcode: asNumber(error['subcode'])
        }
      : undefined,
    expiresAt: asExpiration(data['expires_at']),
    granularScopes: asRecords(data['granular_scopes']).map((item) => ({
      scope: asString(item['scope']) ?? '',
      targetIds: item['target_ids'] === undefined ? undefined : asStrings(item['target_ids'])
    })),
    isValid,
    issuedAt: asExpiration(data['issued_at']),
    scopes: asStrings(data['scopes']),
    type: asString(data['type']),
    userId: asString(data['user_id'])
  })
}

function parseNewToken({
  data,
  status
}: HttpResponse<Record<string, unknown>>): Result<NewToken, InvalidResponseError> {
  const token = asString(data['access_token'])
  if (token === undefined) {
    return err({ code: 'INVALID_RESPONSE', message: 'Meta did not return a token', status })
  }
  const expiresIn = asNumber(data['expires_in'])
  return ok({ expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 1000) : undefined, token })
}

/**
 * Inspects and renews access tokens. All the methods need `appId` and `appSecret`, so use them only
 * on a server.
 */
class TokensResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /**
   * Returns the state, expiration and permissions of a token. Defaults to the token of the client.
   * A token that expired or was revoked is a successful result with `isValid: false`.
   *
   * @see https://developers.facebook.com/docs/graph-api/reference/debug_token
   */
  async inspect(token?: string, options: RequestOptions = {}): AsyncResult<TokenInfo> {
    const inputToken = token === undefined ? await this.http.resolveToken() : ok(token)
    if (inputToken.isErr()) {
      return err(inputToken.error)
    }
    const result = await this.http.json<{ data?: unknown }>({
      ...options,
      auth: 'app',
      method: 'GET',
      path: '/debug_token',
      query: { input_token: inputToken.value }
    })
    return result.andThen(parseTokenInfo)
  }

  /**
   * Exchanges a valid token for a new one that lasts about 60 days. It works with user tokens and,
   * with `isSystemUser`, with the ones of system users that expire.
   *
   * @see https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived
   * @see https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens
   */
  async exchange(
    { token, isSystemUser }: ExchangeTokenInput = {},
    options: RequestOptions = {}
  ): AsyncResult<NewToken> {
    const { appId, appSecret } = this.http
    if (appId.isErr()) {
      return err(appId.error)
    }
    if (appSecret.isErr()) {
      return err(appSecret.error)
    }
    const currentToken = token === undefined ? await this.http.resolveToken() : ok(token)
    if (currentToken.isErr()) {
      return err(currentToken.error)
    }

    const result = await this.http.json<Record<string, unknown>>({
      ...options,
      auth: 'none',
      method: 'GET',
      path: '/oauth/access_token',
      query: {
        client_id: appId.value,
        client_secret: appSecret.value,
        fb_exchange_token: currentToken.value,
        grant_type: 'fb_exchange_token',
        set_token_expires_in_60_days: isSystemUser === true ? true : undefined
      }
    })
    return result.andThen(parseNewToken)
  }

  /**
   * Creates a token for a system user that has the app installed.
   *
   * @see https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens
   */
  async createForSystemUser(
    { systemUserId, scopes, token, neverExpires }: CreateSystemUserTokenInput,
    options: RequestOptions = {}
  ): AsyncResult<NewToken> {
    const { appId, appSecret } = this.http
    if (appId.isErr()) {
      return err(appId.error)
    }
    // The HTTP client uses it to add the `appsecret_proof` that this endpoint requires.
    if (appSecret.isErr()) {
      return err(appSecret.error)
    }

    const body = new FormData()
    body.append('business_app', appId.value)
    body.append('scope', scopes.join(','))
    if (neverExpires !== true) {
      body.append('set_token_expires_in_60_days', 'true')
    }

    const result = await this.http.json<Record<string, unknown>>({
      ...options,
      body,
      method: 'POST',
      path: `/${encodeURIComponent(systemUserId)}/access_tokens`,
      token
    })
    return result.andThen(parseNewToken)
  }
}

export { TokensResource }
export type { CreateSystemUserTokenInput, ExchangeTokenInput, NewToken, TokenInfo }
