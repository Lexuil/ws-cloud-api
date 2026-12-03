import type { Result } from 'neverthrow'
import type { KeyObject } from 'node:crypto'

import { err, ok } from 'neverthrow'
import {
  constants,
  createCipheriv,
  createDecipheriv,
  createPrivateKey,
  privateDecrypt
} from 'node:crypto'

import type { ConfigError } from '@/core/errors'

import { asRecord, asString, isRecord } from '@/core/guards'

const ALGORITHM = 'aes-128-gcm'
const TAG_LENGTH = 16

interface DecryptFlowRequestInput {
  /** The body of the request, parsed as JSON. */
  body: unknown
  /** Private key, in PEM format, of the public key uploaded to Meta. */
  privateKey: string
  /** Needed when the private key is encrypted. */
  passphrase?: string
}

/** The request cannot be decrypted. Respond with a 421 status, so WhatsApp updates the key. */
interface DecryptionError {
  code: 'DECRYPTION_ERROR'
  message: string
}

type FlowRequest =
  /** Meta checks that the endpoint works. Respond with `{ data: { status: 'active' } }`. */
  | { type: 'ping'; version?: string }
  /**
   * WhatsApp rejected your previous response. Respond with `{ data: { acknowledged: true } }`.
   */
  | {
      type: 'error'
      version?: string
      screen?: string
      flowToken?: string
      error: string
      errorMessage?: string
    }
  /** The user did something in the Flow. Respond with the next screen. */
  | {
      type: 'dataExchange'
      version?: string
      /** The user opened the Flow, went back, or submitted a screen or component. */
      action: 'INIT' | 'BACK' | 'data_exchange'
      /** Can be missing in `INIT` and `BACK`. */
      screen?: string
      /** What the user entered. Validate it before using it. */
      data: Record<string, unknown>
      /** The `flowToken` of the message. */
      flowToken?: string
      /** JWT with the Flow token, signed with the app secret. Only in recent Flow versions. */
      flowTokenSignature?: string
    }
  /** The library does not know this action. */
  | { type: 'unknown'; version?: string; raw: Record<string, unknown> }

type FlowResponse =
  | { data: { status: 'active' } }
  | { data: { acknowledged: true } }
  /** Closes the Flow. The `params` arrive in the webhook, as a `flowReply`. */
  | {
      screen: 'SUCCESS'
      data: {
        extension_message_response: { params: { flow_token: string; [name: string]: unknown } }
      }
    }
  /** Shows a screen. Add `error_message` to `data` to show an error in it. */
  | { screen: string; data: Record<string, unknown> }

interface DecryptedFlowRequest {
  request: FlowRequest
  /** Encrypts the response with the key of this request. Send it as plain text. */
  encryptResponse: (response: FlowResponse) => string
}

function parsePrivateKey(key: string, passphrase?: string): Result<KeyObject, ConfigError> {
  try {
    return ok(createPrivateKey({ key, passphrase }))
  } catch {
    // The original error is left out, so nothing related to the key can end up in a log.
    return err({ code: 'CONFIG_ERROR', message: 'The private key or its passphrase is not valid' })
  }
}

function parseRequest(payload: Record<string, unknown>): FlowRequest {
  const { action } = payload
  const version = asString(payload['version'])
  if (action === 'ping') {
    return { type: 'ping', version }
  }
  if (action !== 'INIT' && action !== 'BACK' && action !== 'data_exchange') {
    return { raw: payload, type: 'unknown', version }
  }

  const data = asRecord(payload['data'])
  const screen = asString(payload['screen'])
  const flowToken = asString(payload['flow_token'])
  const error = asString(data['error'])
  // A form can have a field called `error`, so both fields are needed.
  if (error !== undefined && typeof data['error_message'] === 'string') {
    return {
      error,
      errorMessage: asString(data['error_message']),
      flowToken,
      screen,
      type: 'error',
      version
    }
  }
  return {
    action,
    data,
    flowToken,
    flowTokenSignature: asString(payload['flow_token_signature']),
    screen,
    type: 'dataExchange',
    version
  }
}

function decrypt(encrypted: Buffer, key: Buffer, iv: Buffer): unknown {
  const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH })
  decipher.setAuthTag(encrypted.subarray(-TAG_LENGTH))
  const content = Buffer.concat([
    decipher.update(encrypted.subarray(0, -TAG_LENGTH)),
    decipher.final()
  ])
  return JSON.parse(content.toString('utf8'))
}

function encrypt(response: FlowResponse, key: Buffer, requestIv: Buffer): string {
  const iv = requestIv.map((byte) => byte ^ 0xff)
  const cipher = createCipheriv(ALGORITHM, key, iv, { authTagLength: TAG_LENGTH })
  return Buffer.concat([
    cipher.update(JSON.stringify(response), 'utf8'),
    cipher.final(),
    cipher.getAuthTag()
  ]).toString('base64')
}

/**
 * Decrypts a request to the endpoint of a Flow, and returns a function to encrypt the response.
 *
 * Check first that Meta sent the request, with `verifySignature` from `ws-cloud-api/webhooks`, and
 * respond with a 432 status when it did not.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/implementingyourflowendpoint
 */
function decryptFlowRequest({
  body,
  privateKey,
  passphrase
}: DecryptFlowRequestInput): Result<DecryptedFlowRequest, DecryptionError | ConfigError> {
  const key = parsePrivateKey(privateKey, passphrase)
  if (key.isErr()) {
    return err(key.error)
  }

  const fields = asRecord(body)
  const decode = (name: string): Buffer => Buffer.from(asString(fields[name]) ?? '', 'base64')
  try {
    const aesKey = privateDecrypt(
      { key: key.value, oaepHash: 'sha256', padding: constants.RSA_PKCS1_OAEP_PADDING },
      decode('encrypted_aes_key')
    )
    const iv = decode('initial_vector')
    const payload = decrypt(decode('encrypted_flow_data'), aesKey, iv)
    if (isRecord(payload)) {
      return ok({
        encryptResponse: (response) => encrypt(response, aesKey, iv),
        request: parseRequest(payload)
      })
    }
  } catch {
    // Every failure has the same result, so the response does not help to guess the content.
  }
  return err({ code: 'DECRYPTION_ERROR', message: 'The Flow request cannot be decrypted' })
}

export { decryptFlowRequest }
export type {
  DecryptedFlowRequest,
  DecryptFlowRequestInput,
  DecryptionError,
  FlowRequest,
  FlowResponse
}
