import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

interface VerifySignatureInput {
  /**
   * The body exactly as it was received. Parsing it and converting it to JSON again changes it and
   * makes the signature fail.
   */
  rawBody: string | Uint8Array
  /** Value of the `X-Hub-Signature-256` header. */
  signature: string | null | undefined
  /** App secret from the Meta App Dashboard. It is not the access token or the verify token. */
  appSecret: string
}

interface VerifyChallengeInput {
  /** Query parameters of the request. */
  query: Record<string, unknown>
  /** The verify token that you set in the Meta App Dashboard. */
  verifyToken: string
}

function hash(value: string): Buffer {
  return createHash('sha256').update(value).digest()
}

function safeEqual(left: string, right: string): boolean {
  // Hashing gives both values the same length, which `timingSafeEqual` requires.
  return timingSafeEqual(hash(left), hash(right))
}

/**
 * Checks that Meta sent a webhook. Respond with a 401 status when it returns `false`. An empty
 * `appSecret` never matches.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
 */
function verifySignature({ rawBody, signature, appSecret }: VerifySignatureInput): boolean {
  if (!signature || !appSecret) {
    return false
  }
  const expected = createHmac('sha256', appSecret).update(rawBody).digest('hex')
  return safeEqual(signature, `sha256=${expected}`)
}

/**
 * Answers the GET request that Meta sends when you configure the webhook. Returns the text to
 * respond with, or `undefined` when the request is not valid and must be rejected. An empty
 * `verifyToken` never matches.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
 */
function verifyChallenge({ query, verifyToken }: VerifyChallengeInput): string | undefined {
  const token = query['hub.verify_token']
  const challenge = query['hub.challenge']

  if (
    query['hub.mode'] !== 'subscribe' ||
    typeof token !== 'string' ||
    typeof challenge !== 'string' ||
    verifyToken === '' ||
    !safeEqual(token, verifyToken)
  ) {
    return undefined
  }
  return challenge
}

export { verifyChallenge, verifySignature }
export type { VerifyChallengeInput, VerifySignatureInput }
