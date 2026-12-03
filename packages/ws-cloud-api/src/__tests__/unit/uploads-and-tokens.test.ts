import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vite-plus/test'

import type { RequestInfo } from '@/core/config'

import { BASE_URL, getRequest, json, makeClient, metaError, mockFetch, SENT } from '../helpers'

const appSecret = 'APP_SECRET'

function getProof(token: string): string {
  return createHmac('sha256', appSecret).update(token).digest('hex')
}

function getQuery(url: string): Record<string, string> {
  return Object.fromEntries(new URL(url).searchParams)
}

async function readBody(body: unknown): Promise<string> {
  return body instanceof Blob ? body.text() : ''
}

describe('appsecret_proof', () => {
  it('is added only when there is an app secret', async () => {
    const fetch = mockFetch(json(SENT), json(SENT))
    const message = { text: 'Hi', to: '1' }
    await makeClient(fetch, { appSecret }).messages.sendText(message)
    await makeClient(fetch).messages.sendText(message)

    expect(getQuery(getRequest(fetch, 0).url)).toEqual({ appsecret_proof: getProof('TOKEN') })
    expect(getQuery(getRequest(fetch, 1).url)).toEqual({})
  })

  it('is not sent to the server of the files', async () => {
    const url = 'https://lookaside.fbsbx.com/whatsapp?mid=1'
    const fetch = mockFetch(json({ url }), new Response('content'))
    await makeClient(fetch, { appSecret }).media.download('MEDIA')
    expect(getRequest(fetch, 1).url).toBe(url)
  })
})

describe('uploads', () => {
  const file = new File(['0123456789'], 'a.png', { type: 'image/png' })
  const session = { id: 'upload:SESSION?sig=SIGNATURE' }
  const retry = { attempts: 2, baseDelayMs: 1 }

  it('creates a session and sends the file', async () => {
    const fetch = mockFetch(json(session), json({ h: '4::HANDLE' }))
    const infos: RequestInfo[] = []
    const client = makeClient(fetch, { onRequest: (info) => infos.push(info) })
    const result = await client.uploads.create({ file })

    expect(result._unsafeUnwrap()).toEqual({ handle: '4::HANDLE' })
    const [first, second] = [getRequest(fetch, 0), getRequest(fetch, 1)]
    expect(first.method).toBe('POST')
    expect(first.url).toBe(
      `${BASE_URL}/APP_ID/uploads?file_length=10&file_name=a.png&file_type=image%2Fpng`
    )
    expect(second.method).toBe('POST')
    expect(second.url).toBe(`${BASE_URL}/upload:SESSION?sig=SIGNATURE`)
    expect(second.headers.get('authorization')).toBe('OAuth TOKEN')
    expect(second.headers.get('file_offset')).toBe('0')
    expect(second.headers.has('content-type')).toBe(false)
    expect(await readBody(second.body)).toBe('0123456789')
    expect(JSON.stringify(infos)).not.toContain('SIGNATURE')
  })

  it('continues an interrupted upload from where it stopped', async () => {
    const fetch = mockFetch(
      json(session),
      new TypeError('fetch failed'),
      json({ file_offset: '4', id: session.id }),
      json({ h: '4::HANDLE' })
    )
    const result = await makeClient(fetch, { retry }).uploads.create({ file })

    expect(result.isOk()).toBe(true)
    expect(getRequest(fetch, 2)).toMatchObject({ method: 'GET' })
    expect(getRequest(fetch, 3).headers.get('file_offset')).toBe('4')
    expect(await readBody(getRequest(fetch, 3).body)).toBe('456789')
  })

  it('does not retry by default, or when Meta rejects the file', async () => {
    const interrupted = mockFetch(json(session), new TypeError('fetch failed'))
    const first = await makeClient(interrupted).uploads.create({ file })
    expect(first._unsafeUnwrapErr().code).toBe('NETWORK_ERROR')

    const rejected = mockFetch(json(session), metaError(100))
    const second = await makeClient(rejected, { retry }).uploads.create({ file })
    expect(second._unsafeUnwrapErr()).toMatchObject({ category: 'invalid_request' })
    expect(rejected).toHaveBeenCalledTimes(2)
  })

  it('needs the app ID and the type of the file', async () => {
    const fetch = mockFetch()
    const noApp = await makeClient(fetch, { appId: undefined }).uploads.create({ file })
    const noType = await makeClient(fetch).uploads.create({ file: new Blob(['a']) })
    expect(noApp._unsafeUnwrapErr().code).toBe('CONFIG_ERROR')
    expect(noType._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR')
  })
})

describe('tokens', () => {
  it('inspects a token with the credentials of the app', async () => {
    const data = {
      app_id: 'APP_ID',
      data_access_expires_at: 0,
      expires_at: 1_700_000_000,
      granular_scopes: [{ scope: 'a', target_ids: ['1'] }, { scope: 'b' }],
      is_valid: true,
      scopes: ['a', 'b'],
      type: 'SYSTEM_USER',
      user_id: 'USER'
    }
    const fetch = mockFetch(json({ data }), json({ data }))
    const { tokens } = makeClient(fetch, { appSecret })
    const result = await tokens.inspect()
    await tokens.inspect('OTHER')

    expect(result._unsafeUnwrap()).toEqual({
      appId: 'APP_ID',
      expiresAt: new Date(1_700_000_000_000),
      granularScopes: [{ scope: 'a', targetIds: ['1'] }, { scope: 'b' }],
      isValid: true,
      scopes: ['a', 'b'],
      type: 'SYSTEM_USER',
      userId: 'USER'
    })
    expect(getRequest(fetch, 0).url).toBe(`${BASE_URL}/debug_token?input_token=TOKEN`)
    expect(getRequest(fetch, 0).headers.get('authorization')).toBe('Bearer APP_ID|APP_SECRET')
    expect(getQuery(getRequest(fetch, 1).url)).toEqual({ input_token: 'OTHER' })
  })

  it('returns why a token is not valid', async () => {
    const data = { error: { code: 190, message: 'M', subcode: 463 }, is_valid: false }
    const result = await makeClient(mockFetch(json({ data })), { appSecret }).tokens.inspect('OLD')
    expect(result._unsafeUnwrap()).toMatchObject({
      error: { message: 'M', metaCode: 190, metaSubcode: 463 },
      isValid: false
    })
  })

  it('exchanges a token without sending it in the headers', async () => {
    const fetch = mockFetch(
      json({ access_token: 'NEW', expires_in: 60 }),
      json({ access_token: 'NEW' })
    )
    const { tokens } = makeClient(fetch, { appSecret })
    const before = Date.now()
    const system = await tokens.exchange({ isSystemUser: true })
    const user = await tokens.exchange({ token: 'SHORT' })

    expect(system._unsafeUnwrap().token).toBe('NEW')
    expect(system._unsafeUnwrap().expiresAt?.getTime()).toBeGreaterThanOrEqual(before + 60_000)
    expect(user._unsafeUnwrap()).toEqual({ token: 'NEW' })
    expect(getRequest(fetch, 0).headers.has('authorization')).toBe(false)
    expect(getRequest(fetch, 0).url).toMatch(/\/v26\.0\/oauth\/access_token\?/)
    const query = { client_id: 'APP_ID', client_secret: appSecret, grant_type: 'fb_exchange_token' }
    expect(getQuery(getRequest(fetch, 0).url)).toEqual({
      ...query,
      fb_exchange_token: 'TOKEN',
      set_token_expires_in_60_days: 'true'
    })
    expect(getQuery(getRequest(fetch, 1).url)).toEqual({ ...query, fb_exchange_token: 'SHORT' })
  })

  it('creates a token for a system user', async () => {
    const fetch = mockFetch(json({ access_token: 'NEW' }), json({ access_token: 'NEW' }))
    const { tokens } = makeClient(fetch, { appSecret })
    await tokens.createForSystemUser({ scopes: ['a', 'b'], systemUserId: 'USER', token: 'ADMIN' })
    await tokens.createForSystemUser({ neverExpires: true, scopes: ['a'], systemUserId: 'USER' })

    const forms = [0, 1].map((index) => {
      const { body } = getRequest(fetch, index)
      return body instanceof FormData ? Object.fromEntries(body) : undefined
    })
    expect(forms).toEqual([
      { business_app: 'APP_ID', scope: 'a,b', set_token_expires_in_60_days: 'true' },
      { business_app: 'APP_ID', scope: 'a' }
    ])
    const { headers, url } = getRequest(fetch, 0)
    expect(url).toBe(`${BASE_URL}/USER/access_tokens?appsecret_proof=${getProof('ADMIN')}`)
    expect(headers.get('authorization')).toBe('Bearer ADMIN')
  })

  it('needs the app secret', async () => {
    const fetch = mockFetch()
    const { tokens } = makeClient(fetch)
    const results = [
      await tokens.inspect(),
      await tokens.exchange(),
      await tokens.createForSystemUser({ scopes: [], systemUserId: 'USER' })
    ]
    for (const result of results) {
      expect(result._unsafeUnwrapErr().code).toBe('CONFIG_ERROR')
    }
    expect(fetch).not.toHaveBeenCalled()
  })
})
