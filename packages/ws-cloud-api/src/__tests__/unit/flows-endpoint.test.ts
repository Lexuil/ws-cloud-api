import {
  constants,
  createCipheriv,
  createDecipheriv,
  generateKeyPairSync,
  publicEncrypt,
  randomBytes
} from 'node:crypto'
import { describe, expect, it } from 'vite-plus/test'

import { decryptFlowRequest } from '@/flows-endpoint'

const passphrase = 'PASSPHRASE'
const keys = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { cipher: 'aes-256-cbc', format: 'pem', passphrase, type: 'pkcs8' },
  publicKeyEncoding: { format: 'pem', type: 'spki' }
})
const { privateKey } = keys
const aesKey = randomBytes(16)
const iv = randomBytes(16)

/** Does what WhatsApp does to send a request. */
function encryptRequest(payload: unknown): Record<string, string> {
  const cipher = createCipheriv('aes-128-gcm', aesKey, iv)
  const data = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
    cipher.getAuthTag()
  ])
  const encryptedKey = publicEncrypt(
    { key: keys.publicKey, oaepHash: 'sha256', padding: constants.RSA_PKCS1_OAEP_PADDING },
    aesKey
  )
  return {
    encrypted_aes_key: encryptedKey.toString('base64'),
    encrypted_flow_data: data.toString('base64'),
    initial_vector: iv.toString('base64')
  }
}

/** Does what WhatsApp does to read a response. */
function decryptResponse(response: string): unknown {
  const data = Buffer.from(response, 'base64')
  const invertedIv = Buffer.from(iv.map((byte) => 255 - byte))
  const decipher = createDecipheriv('aes-128-gcm', aesKey, invertedIv)
  decipher.setAuthTag(data.subarray(-16))
  const content = Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()])
  return JSON.parse(content.toString('utf8'))
}

describe('decryptFlowRequest', () => {
  it('decrypts the request and encrypts the response', () => {
    const body = encryptRequest({
      action: 'data_exchange',
      data: { name: 'Muñoz 👍' },
      flow_token: 'TOKEN',
      screen: 'FIRST',
      version: '3.0'
    })
    const { encryptResponse, request } = decryptFlowRequest({
      body,
      passphrase,
      privateKey
    })._unsafeUnwrap()

    expect(request).toEqual({
      action: 'data_exchange',
      data: { name: 'Muñoz 👍' },
      flowToken: 'TOKEN',
      screen: 'FIRST',
      type: 'dataExchange',
      version: '3.0'
    })
    const response = { data: { message: 'Añadido' }, screen: 'SECOND' }
    expect(decryptResponse(encryptResponse(response))).toEqual(response)
  })

  it.each([
    [{ action: 'ping' }, { type: 'ping' }],
    [{ action: 'INIT' }, { action: 'INIT', data: {}, type: 'dataExchange' }],
    [
      { action: 'data_exchange', data: { error: 'KEY', error_message: 'M' }, flow_token: 'T' },
      { error: 'KEY', errorMessage: 'M', flowToken: 'T', type: 'error' }
    ],
    [
      { action: 'data_exchange', data: { error: 'a field of the form' } },
      { action: 'data_exchange', data: { error: 'a field of the form' }, type: 'dataExchange' }
    ],
    [{ action: 'new' }, { raw: { action: 'new' }, type: 'unknown' }]
  ])('parses %j', (payload, expected) => {
    const result = decryptFlowRequest({ body: encryptRequest(payload), passphrase, privateKey })
    expect(result._unsafeUnwrap().request).toEqual(expected)
  })

  it('rejects requests that cannot be decrypted', () => {
    const valid = encryptRequest({ action: 'ping' })
    const tampered = Buffer.from(valid['encrypted_flow_data'], 'base64')
    tampered[0] ^= 1
    const bodies = [
      undefined,
      'text',
      {},
      { ...valid, encrypted_aes_key: 'AAAA' },
      { ...valid, encrypted_flow_data: tampered.toString('base64') },
      { ...valid, encrypted_flow_data: 'AAAA' },
      { ...valid, initial_vector: '' },
      encryptRequest('not an object')
    ]
    for (const body of bodies) {
      const result = decryptFlowRequest({ body, passphrase, privateKey })
      expect(result._unsafeUnwrapErr().code).toBe('DECRYPTION_ERROR')
    }
  })

  it('does not include the key in the error when it is not valid', () => {
    const body = encryptRequest({ action: 'ping' })
    for (const input of [{ passphrase: 'WRONG', privateKey }, { privateKey: 'NOT A KEY' }]) {
      const error = decryptFlowRequest({ body, ...input })._unsafeUnwrapErr()
      expect(error).toEqual({
        code: 'CONFIG_ERROR',
        message: 'The private key or its passphrase is not valid'
      })
    }
  })
})
