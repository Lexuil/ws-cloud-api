import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { WhatsAppClient } from 'ws-cloud-api'
import { schemas } from 'ws-cloud-api/arktype'

import type { Exchange } from '@/lib/trace'
import type { Operation } from '@/operations/define'

import { Simulator } from '@/lib/simulator'
import { createTracedFetch } from '@/lib/trace'
import { operations } from '@/operations'
import { simulatedApp, simulatedOptions } from '@/state/connection'

const target = { to: '573001234567' }

function createClient(simulator: Simulator, exchanges: Exchange[]): WhatsAppClient {
  return new WhatsAppClient({
    ...simulatedOptions,
    ...simulatedApp,
    fetch: createTracedFetch(simulator.transport, (exchange) => {
      exchanges.push(exchange)
    }),
    schemas
  })
}

const cases = operations.flatMap((operation) =>
  (operation.examples.length === 0 ? [{ input: {}, name: 'no input' }] : operation.examples).map(
    (example): [string, string, Operation, object] => [
      operation.id,
      example.name,
      operation,
      example.input
    ]
  )
)

// The first Flow of the simulator is a draft, and these need other states.
const expectedErrors = new Set(['flows.deprecate', 'flows.getPublicKey'])

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('operations', () => {
  it.each(cases)('%s works with the example "%s"', async (id, _name, operation, input) => {
    vi.stubGlobal('fetch', async () => new Response('sample'))
    const exchanges: Exchange[] = []
    const client = createClient(new Simulator(), exchanges)
    const args = operation.getArguments({
      ...(operation.target === undefined ? {} : target),
      ...input
    })

    const result = await operation.run(client, args)

    expect(result.isErr() ? result.error : undefined).toEqual(
      expectedErrors.has(id) ? expect.anything() : undefined
    )
    expect(exchanges.length).toBeGreaterThan(0)
    expect(JSON.stringify(exchanges)).not.toContain('SIMULATED_SECRET')
    expect(JSON.stringify(exchanges.map(({ headers, url }) => [headers, url]))).not.toContain(
      'SIMULATED_TOKEN'
    )
  })

  it('covers every method of the library', () => {
    const client = new WhatsAppClient(simulatedOptions)
    const resources = new Set(operations.map((operation) => operation.resource))
    const internal = new Set([
      'changeSubscription',
      'change',
      'configurePhoneNumber',
      'constructor',
      'deleteWhere',
      'getOffset',
      'post',
      'save',
      'send',
      'sendInteractive',
      'updateReceived'
    ])
    // They repeat `list` until the last page, or read one item of it.
    const repeated = new Set([
      'blockedUsers.listAll',
      'flows.listAll',
      'phoneNumbers.listAll',
      'qrCodes.get',
      'qrCodes.listAll'
    ])
    const methods = [...resources].flatMap((resource) =>
      Object.getOwnPropertyNames(Object.getPrototypeOf(client[resource]))
        .filter((method) => !internal.has(method))
        .map((method) => `${resource}.${method}`)
    )
    const covered = new Set(operations.map((operation) => operation.id))

    expect(methods.filter((method) => !covered.has(method) && !repeated.has(method))).toEqual([])
  })
})

describe('simulator', () => {
  it('rejects a template with the wrong number of variables', async () => {
    const client = createClient(new Simulator(), [])
    const result = await client.messages.sendTemplate({
      ...target,
      language: 'en_US',
      name: 'order_shipped'
    })
    expect(result._unsafeUnwrapErr()).toMatchObject({ code: 'API_ERROR', metaCode: 132_000 })
  })

  it('follows the pages of a list', async () => {
    const exchanges: Exchange[] = []
    const result = await createClient(new Simulator(), exchanges).templates.listAll()
    expect(result._unsafeUnwrap()).toHaveLength(5)
    expect(exchanges).toHaveLength(3)
  })

  it('reports a message that cannot be delivered in a webhook, not in the response', async () => {
    const webhooks: unknown[] = []
    const simulator = new Simulator({
      getFailure: () => 'windowClosed',
      onWebhook: (payload) => {
        webhooks.push(payload)
      }
    })
    const result = await createClient(simulator, []).messages.sendText({ ...target, text: 'Hi' })
    expect(result.isOk()).toBe(true)
    expect(JSON.stringify(webhooks)).toContain('131047')
  })
})
