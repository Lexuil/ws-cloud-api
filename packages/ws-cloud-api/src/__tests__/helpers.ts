import type { Mock } from 'vite-plus/test'

import { vi } from 'vite-plus/test'

import type { WhatsAppClientOptions } from '@/core/config'

import { WhatsAppClient } from '@/client'

type FetchMock = Mock<typeof globalThis.fetch>

interface RecordedRequest {
  url: string
  method?: string
  headers: Headers
  /** Parsed JSON, or the `FormData` as it was sent. */
  body: unknown
}

const BASE_URL = 'https://graph.facebook.com/v26.0'
const SENT = { contacts: [{ input: 'PHONE', wa_id: 'WA_ID' }], messages: [{ id: 'wamid.ID' }] }

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status })
}

function metaError(code: number, status = 400): Response {
  return json(
    {
      error: {
        code,
        error_data: { details: 'DETAILS', messaging_product: 'whatsapp' },
        error_subcode: 2_494_010,
        fbtrace_id: 'TRACE',
        message: `(#${code}) MESSAGE`,
        type: 'OAuthException'
      }
    },
    status
  )
}

/** Answers each request with the next response. Fails when there are more requests than responses. */
function mockFetch(...responses: (Response | Error)[]): FetchMock {
  const pending = [...responses]
  return vi.fn<typeof globalThis.fetch>(async () => {
    const next = pending.shift()
    if (next === undefined) {
      throw new Error('Unexpected request')
    }
    if (next instanceof Error) {
      throw next
    }
    return next
  })
}

function getRequest(fetch: FetchMock, index = 0): RecordedRequest {
  const [url, init] = fetch.mock.calls[index]
  return {
    body: typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body,
    headers: new Headers(init?.headers),
    method: init?.method,
    url: url instanceof Request ? url.url : String(url)
  }
}

function makeClient(
  fetch: typeof globalThis.fetch,
  options: Partial<WhatsAppClientOptions> = {}
): WhatsAppClient {
  return new WhatsAppClient({
    appId: 'APP_ID',
    businessAccountId: 'WABA_ID',
    fetch,
    phoneNumberId: 'PHONE_ID',
    token: 'TOKEN',
    ...options
  })
}

export { BASE_URL, getRequest, json, makeClient, metaError, mockFetch, SENT }
