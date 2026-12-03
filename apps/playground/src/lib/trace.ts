type Body =
  | { kind: 'none' }
  | { kind: 'json'; value: unknown }
  | { kind: 'form'; entries: [name: string, value: string | File][]; isMultipart: boolean }
  | { kind: 'file'; file: Blob }

/** One HTTP request of the library, and what came back. The secrets are already hidden. */
interface Exchange {
  method: string
  url: string
  headers: Record<string, string>
  body: Body
  status?: number
  response?: Body
  durationMs?: number
  /** Why there was no response. */
  failure?: string
}

interface GraphRequest {
  method: string
  url: URL
  headers: Headers
  body: Body
  signal?: AbortSignal
}

type Transport = (request: GraphRequest) => Promise<Response>

const HIDDEN = '••••••'
const secretParameters = [
  'access_token',
  'appsecret_proof',
  'client_secret',
  'fb_exchange_token',
  'input_token'
]

function hideSecrets(url: URL): string {
  const copy = new URL(url)
  const names = secretParameters.filter((name) => copy.searchParams.has(name))
  for (const name of names) {
    copy.searchParams.set(name, 'HIDDEN')
  }
  return names.length === 0 ? copy.href : copy.href.replaceAll('=HIDDEN', `=${HIDDEN}`)
}

function readHeaders(headers: Headers): Record<string, string> {
  return Object.fromEntries(
    [...headers].map(([name, value]) => [
      name.replaceAll(/(^|-)[a-z]/g, (letter) => letter.toUpperCase()),
      name === 'authorization' ? `${value.split(' ')[0]} ${HIDDEN}` : value
    ])
  )
}

function readBody(body: RequestInit['body']): Body {
  if (typeof body === 'string') {
    return { kind: 'json', value: JSON.parse(body) as unknown }
  }
  if (body instanceof FormData || body instanceof URLSearchParams) {
    return { entries: [...body.entries()], isMultipart: body instanceof FormData, kind: 'form' }
  }
  return body instanceof Blob ? { file: body, kind: 'file' } : { kind: 'none' }
}

async function readResponse(response: Response): Promise<Body> {
  if (response.headers.get('content-type')?.includes('json') === true) {
    const text = await response.text()
    try {
      return { kind: 'json', value: JSON.parse(text) as unknown }
    } catch {
      return { file: new Blob([text]), kind: 'file' }
    }
  }
  return { file: await response.blob(), kind: 'file' }
}

/** Creates a `fetch` for the client that records what the library sends and receives. */
function createTracedFetch(
  transport: Transport | undefined,
  onExchange: (exchange: Exchange) => void
): typeof globalThis.fetch {
  return async (input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : input)
    const request: GraphRequest = {
      body: readBody(init.body),
      headers: new Headers(init.headers),
      method: init.method ?? 'GET',
      signal: init.signal ?? undefined,
      url
    }
    const exchange: Exchange = {
      body: request.body,
      headers: readHeaders(request.headers),
      method: request.method,
      url: hideSecrets(url)
    }
    const startedAt = performance.now()

    try {
      const response = await (transport === undefined
        ? globalThis.fetch(url, init)
        : transport(request))
      const durationMs = Math.round(performance.now() - startedAt)
      onExchange({
        ...exchange,
        durationMs,
        response: await readResponse(response.clone()),
        status: response.status
      })
      return response
    } catch (error: unknown) {
      onExchange({
        ...exchange,
        durationMs: Math.round(performance.now() - startedAt),
        failure: error instanceof Error ? error.message : String(error)
      })
      throw error
    }
  }
}

export { createTracedFetch, HIDDEN }
export type { Body, Exchange, GraphRequest, Transport }
