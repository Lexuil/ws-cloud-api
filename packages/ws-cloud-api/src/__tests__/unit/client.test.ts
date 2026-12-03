import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

import type { ResponseInfo } from '@/core/config'

import { WhatsAppClient } from '@/client'

import { BASE_URL, getRequest, json, makeClient, metaError, mockFetch, SENT } from '../helpers'

const text = { text: 'SECRET TEXT', to: '15550001111' }

/** Like the real `fetch`, it only finishes when its signal aborts. */
async function hangingFetch(_url: unknown, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => {
      reject(new Error('aborted'))
    })
  })
}

afterEach(() => {
  vi.unstubAllEnvs()
  vi.useRealTimers()
})

describe('configuration', () => {
  it.each(['24.0', 'v24.0'])('accepts the API version %s', async (apiVersion) => {
    const fetch = mockFetch(json(SENT))
    await makeClient(fetch, { apiVersion }).messages.sendText(text)
    expect(getRequest(fetch).url).toBe('https://graph.facebook.com/v24.0/PHONE_ID/messages')
  })

  it('rejects an invalid API version', () => {
    expect(() => makeClient(mockFetch(), { apiVersion: 'latest' })).toThrow(TypeError)
  })

  it('asks for the token on each request, so it can be rotated', async () => {
    const fetch = mockFetch(json(SENT), json(SENT))
    const token = vi.fn().mockResolvedValueOnce('FIRST').mockResolvedValueOnce('SECOND')
    const client = makeClient(fetch, { token })
    await client.messages.sendText(text)
    await client.messages.sendText(text)

    expect(getRequest(fetch, 0).headers.get('authorization')).toBe('Bearer FIRST')
    expect(getRequest(fetch, 1).headers.get('authorization')).toBe('Bearer SECOND')
  })

  it('returns an error when there is no token', async () => {
    const fetch = mockFetch()
    const failing = makeClient(fetch, { token: async () => Promise.reject(new Error('vault')) })

    for (const client of [makeClient(fetch, { token: '' }), failing]) {
      const result = await client.messages.sendText(text)
      expect(result._unsafeUnwrapErr()).toMatchObject({ code: 'CONFIG_ERROR' })
    }
    expect(fetch).not.toHaveBeenCalled()
  })

  it('does not call Meta when an ID is missing', async () => {
    const fetch = mockFetch()
    const client = new WhatsAppClient({ fetch, token: 'TOKEN' })
    const results = [
      await client.messages.sendText(text),
      await client.messages.markAsRead('wamid.ID'),
      await client.media.upload({ file: new Blob(['a'], { type: 'text/plain' }) }),
      await client.templates.list()
    ]

    for (const result of results) {
      expect(result._unsafeUnwrapErr()).toMatchObject({ code: 'CONFIG_ERROR' })
    }
    expect(fetch).not.toHaveBeenCalled()
  })

  it('creates a client for another phone number with the same options', async () => {
    const fetch = mockFetch(json(SENT), json(SENT))
    const client = makeClient(fetch)
    await client.phone('OTHER').messages.sendText(text)
    await client.messages.sendText(text)

    expect(getRequest(fetch, 0).url).toBe(`${BASE_URL}/OTHER/messages`)
    expect(getRequest(fetch, 0).headers.get('authorization')).toBe('Bearer TOKEN')
    expect(getRequest(fetch, 1).url).toBe(`${BASE_URL}/PHONE_ID/messages`)
  })

  it('reads the environment only in fromEnv', async () => {
    vi.stubEnv('WS_TOKEN', 'ENV_TOKEN')
    vi.stubEnv('WS_PHONE_NUMBER_ID', 'ENV_PHONE')
    vi.stubEnv('WS_CA_VERSION', '25.0')
    const fetch = mockFetch(json(SENT))
    await WhatsAppClient.fromEnv({ fetch }).messages.sendText(text)
    expect(getRequest(fetch).url).toBe('https://graph.facebook.com/v25.0/ENV_PHONE/messages')

    const result = await new WhatsAppClient({ fetch, token: 'T' }).messages.sendText(text)
    expect(result.isErr()).toBe(true)

    vi.stubEnv('WS_TOKEN', '')
    expect(() => WhatsAppClient.fromEnv()).toThrow('WS_TOKEN')
  })

  it('calls endpoints that the library does not cover', async () => {
    const fetch = mockFetch(json({ verified_name: 'NAME' }))
    const result = await makeClient(fetch).request<{ verified_name: string }>({
      method: 'GET',
      path: '/PHONE_ID',
      query: { fields: 'verified_name', limit: undefined }
    })

    expect(result._unsafeUnwrap().verified_name).toBe('NAME')
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/PHONE_ID?fields=verified_name`)
  })
})

describe('errors', () => {
  it('keeps the details of the error from Meta', async () => {
    const result = await makeClient(mockFetch(metaError(131_047))).messages.sendText(text)
    expect(result._unsafeUnwrapErr()).toEqual({
      category: 'window_closed',
      code: 'API_ERROR',
      details: 'DETAILS',
      fbtraceId: 'TRACE',
      message: '(#131047) MESSAGE',
      metaCode: 131_047,
      metaSubcode: 2_494_010,
      retryable: false,
      status: 400
    })
  })

  it.each([
    [190, 401, 'auth', false],
    [200, 403, 'auth', false],
    [131_031, 403, 'account', false],
    [130_429, 429, 'rate_limit', true],
    [131_048, 429, 'rate_limit', false],
    [131_026, 400, 'undeliverable', false],
    [131_016, 500, 'temporary', true],
    [132_001, 404, 'invalid_request', false],
    [999_999, 400, 'other', false],
    [999_999, 503, 'temporary', true]
  ])('classifies %i with status %i as %s', async (code, status, category, retryable) => {
    const result = await makeClient(mockFetch(metaError(code, status))).messages.sendText(text)
    expect(result._unsafeUnwrapErr()).toMatchObject({ category, retryable })
  })

  it('handles an error page that is not JSON', async () => {
    const fetch = mockFetch(new Response('<html>', { status: 502 }))
    const result = await makeClient(fetch).messages.sendText(text)
    expect(result._unsafeUnwrapErr()).toMatchObject({
      category: 'temporary',
      code: 'API_ERROR',
      status: 502
    })
  })

  it.each([new Response('OK'), json([]), json({ messages: [] })])(
    'reports a successful response without the expected content',
    async (response) => {
      const result = await makeClient(mockFetch(response)).messages.sendText(text)
      expect(result._unsafeUnwrapErr()).toMatchObject({ code: 'INVALID_RESPONSE', status: 200 })
    }
  )

  it('reports a connection failure', async () => {
    const cause = new TypeError('fetch failed')
    const result = await makeClient(mockFetch(cause)).messages.sendText(text)
    expect(result._unsafeUnwrapErr()).toMatchObject({ cause, code: 'NETWORK_ERROR' })
  })

  it('distinguishes a timeout from an abort', async () => {
    const client = makeClient(hangingFetch)
    const timeout = await client.messages.sendText(text, { timeoutMs: 5 })
    expect(timeout._unsafeUnwrapErr().code).toBe('TIMEOUT')

    const aborted = await client.messages.sendText(text, { signal: AbortSignal.timeout(5) })
    expect(aborted._unsafeUnwrapErr().code).toBe('ABORTED')
  })
})

describe('retries', () => {
  const retry = { attempts: 2, baseDelayMs: 1 }

  it('does not retry by default', async () => {
    const fetch = mockFetch(metaError(130_429, 429), json(SENT))
    const result = await makeClient(fetch).messages.sendText(text)
    expect(result.isErr()).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('retries a message that was rejected by a rate limit', async () => {
    const fetch = mockFetch(metaError(130_429, 429), metaError(131_056), json(SENT))
    const result = await makeClient(fetch, { retry }).messages.sendText(text)
    expect(result._unsafeUnwrap().messageId).toBe('wamid.ID')
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('stops after the configured attempts', async () => {
    const fetch = mockFetch(...[1, 2, 3, 4].map(() => metaError(130_429, 429)))
    await makeClient(fetch, { retry }).messages.sendText(text)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it.each([
    ['a 5xx response', () => metaError(131_000, 500)],
    ['a lost connection', () => new TypeError('fetch failed')]
  ])('never sends a message again after %s', async (_name, makeFailure) => {
    const fetch = mockFetch(makeFailure(), json(SENT))
    const result = await makeClient(fetch, { retry }).messages.sendText(text)
    expect(result.isErr()).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('never sends a message again after a timeout', async () => {
    const fetch = vi.fn(hangingFetch)
    await makeClient(fetch, { retry, timeoutMs: 5 }).messages.sendText(text)
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('retries reads after a temporary failure', async () => {
    const fetch = mockFetch(metaError(2, 500), new TypeError('fetch failed'), json({ data: [] }))
    const result = await makeClient(fetch, { retry }).templates.list()
    expect(result.isOk()).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('stops waiting when the caller aborts', async () => {
    const controller = new AbortController()
    const fetch = vi.fn<typeof globalThis.fetch>(async (_url, init) => {
      if (init?.signal?.aborted === true) {
        throw new Error('aborted')
      }
      setTimeout(() => {
        controller.abort()
      }, 5)
      return metaError(130_429, 429)
    })
    const client = makeClient(fetch, { retry: { attempts: 1, baseDelayMs: 60_000 } })
    const result = await client.messages.sendText(text, { signal: controller.signal })
    expect(result._unsafeUnwrapErr().code).toBe('ABORTED')
  })
})

describe('hooks and logs', () => {
  it('reports requests without private data, and writes no logs', async () => {
    const logs = (['debug', 'error', 'info', 'log', 'warn'] as const).map((method) =>
      vi.spyOn(console, method)
    )
    const infos: unknown[] = []
    const client = makeClient(mockFetch(json(SENT), metaError(131_026)), {
      onRequest: (info) => infos.push(info),
      onResponse: (info: ResponseInfo) => infos.push(info)
    })
    await client.messages.sendText(text)
    await client.messages.sendText(text)

    expect(infos).toHaveLength(4)
    expect(infos[0]).toEqual({ attempt: 1, method: 'POST', path: '/PHONE_ID/messages' })
    expect(infos[3]).toMatchObject({ durationMs: expect.any(Number), status: 400 })
    expect(JSON.stringify(infos)).not.toMatch(/TOKEN|SECRET|15550001111/)
    for (const log of logs) {
      expect(log).not.toHaveBeenCalled()
    }
  })

  it('ignores hooks that throw', async () => {
    const fail = vi.fn().mockThrow(new Error('hook'))
    const client = makeClient(mockFetch(json(SENT)), { onRequest: fail, onResponse: fail })
    const result = await client.messages.sendText(text)
    expect(result.isOk()).toBe(true)
    expect(fail).toHaveBeenCalledTimes(2)
  })
})
