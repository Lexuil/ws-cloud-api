import type { StandardSchemaV1 } from './standard-schema'

import { asNumber, asRecord, asRecords, asString } from './guards'

/**
 * What an error from Meta means for the caller:
 *
 * - `auth`: the access token or its permissions are not valid.
 * - `account`: the business account or phone number is restricted or not set up.
 * - `rate_limit`: too many requests or messages.
 * - `window_closed`: the 24-hour customer service window is closed. Send a template instead.
 * - `undeliverable`: this recipient cannot receive the message.
 * - `temporary`: Meta had a problem. Trying again later can work.
 * - `invalid_request`: the request itself is wrong and will keep failing.
 * - `other`: not classified.
 */
type ErrorCategory =
  | 'auth'
  | 'account'
  | 'rate_limit'
  | 'window_closed'
  | 'undeliverable'
  | 'temporary'
  | 'invalid_request'
  | 'other'

/** An error that Meta reports inside a webhook or next to a result. */
interface ErrorDetails {
  metaCode?: number
  title?: string
  message?: string
  details?: string
  category: ErrorCategory
  retryable: boolean
}

/** Meta rejected the request. */
interface ApiError {
  code: 'API_ERROR'
  message: string
  /** HTTP status of the response. */
  status: number
  /** Meta's error code, such as `131047`. */
  metaCode?: number
  metaSubcode?: number
  /** Meta's explanation of this specific failure. */
  details?: string
  /** Identifier to give to Meta's support. */
  fbtraceId?: string
  category: ErrorCategory
  /**
   * Whether the same request can work later. Be careful with messages: after a `temporary` error,
   * Meta may have accepted the message, so sending it again can deliver it twice.
   */
  retryable: boolean
}

/** The request did not reach Meta, or the connection was lost before the response. */
interface NetworkError {
  code: 'NETWORK_ERROR'
  message: string
  cause: unknown
}

/** There was no response in time. The request may have been processed. */
interface TimeoutError {
  code: 'TIMEOUT'
  message: string
}

/** The caller aborted the request through its `signal`. */
interface AbortedError {
  code: 'ABORTED'
  message: string
}

/** The data does not match the schema. Nothing was sent to Meta. */
interface ValidationError {
  code: 'VALIDATION_ERROR'
  message: string
  /** Problems reported by the schema. They can quote the data, so think twice before logging them. */
  issues: readonly StandardSchemaV1.Issue[]
}

/** Meta answered successfully, but not with the expected content. */
interface InvalidResponseError {
  code: 'INVALID_RESPONSE'
  message: string
  status: number
}

/** The client lacks a value that this operation needs. */
interface ConfigError {
  code: 'CONFIG_ERROR'
  message: string
  cause?: unknown
}

type WhatsAppError =
  | ApiError
  | NetworkError
  | TimeoutError
  | AbortedError
  | ValidationError
  | InvalidResponseError
  | ConfigError

const codesByCategory: [category: ErrorCategory, codes: number[]][] = [
  ['account', [368, 130_497, 131_031, 131_037, 131_042, 131_045, 133_010, 134_011]],
  ['auth', [0, 3, 10, 190, 131_005]],
  [
    'invalid_request',
    [
      33, 100, 131_008, 131_009, 131_051, 131_053, 131_055, 131_063, 132_000, 132_001, 132_005,
      132_007, 132_012, 132_015, 132_016, 132_018, 132_068, 132_069, 134_100, 135_000
    ]
  ],
  ['rate_limit', [4, 80_007, 130_429, 131_048, 131_056, 131_064, 133_016]],
  [
    'temporary',
    [2, 131_000, 131_016, 131_057, 133_004, 133_015, 134_101, 139_102, 139_103, 2_494_100]
  ],
  ['undeliverable', [130_403, 130_472, 131_021, 131_026, 131_049, 131_050, 131_066]],
  ['window_closed', [131_047]]
]

const categoryByCode = new Map(
  codesByCategory.flatMap(([category, codes]) => codes.map((code) => [code, category] as const))
)

/** Limits that clear on their own. The others need action, such as improving the quality rating. */
const transientRateLimits = new Set([4, 80_007, 130_429, 131_056])

function getCategory(metaCode: number | undefined, status: number | undefined): ErrorCategory {
  const known = metaCode === undefined ? undefined : categoryByCode.get(metaCode)
  if (known !== undefined) {
    return known
  }
  if (metaCode !== undefined && metaCode >= 200 && metaCode <= 299) {
    return 'auth'
  }
  if (status === 429) {
    return 'rate_limit'
  }
  if (status !== undefined && status >= 500) {
    return 'temporary'
  }
  return 'other'
}

/**
 * Classifies an error code from a response or from a webhook.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes
 */
function classifyError(
  metaCode: number | undefined,
  status?: number
): { category: ErrorCategory; retryable: boolean } {
  const category = getCategory(metaCode, status)
  const retryable =
    category === 'temporary' ||
    (category === 'rate_limit' && (metaCode === undefined || transientRateLimits.has(metaCode)))

  return { category, retryable }
}

function parseErrorDetails(value: unknown): ErrorDetails[] {
  return asRecords(value).map((error) => {
    const metaCode = asNumber(error['code'])
    const { category, retryable } = classifyError(metaCode)
    return {
      category,
      details: asString(asRecord(error['error_data'])['details']),
      message: asString(error['message']),
      metaCode,
      retryable,
      title: asString(error['title'])
    }
  })
}

export type {
  AbortedError,
  ApiError,
  ConfigError,
  ErrorCategory,
  ErrorDetails,
  InvalidResponseError,
  NetworkError,
  TimeoutError,
  ValidationError,
  WhatsAppError
}
export { classifyError, parseErrorDetails }
