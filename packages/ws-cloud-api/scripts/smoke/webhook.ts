import type { WebhookEvent } from 'ws-cloud-api/webhooks'

import { randomUUID } from 'node:crypto'
import { parseWebhook, verifyChallenge, verifySignature } from 'ws-cloud-api/webhooks'

/**
 * Receives webhooks on any path, such as `/meta/webhook`, and prints their events. It does not send anything. Phone numbers
 * and message contents are only printed with `--full`.
 */
const port = 3100
const full = process.argv.includes('--full')
const appSecret = process.env.WS_APP_SECRET ?? ''
const verifyToken = process.env.WS_VERIFY_TOKEN || randomUUID()

function printEvent(event: WebhookEvent): void {
  switch (event.type) {
    case 'message': {
      console.log(`\nmessage: ${event.content.type}\n  ${event.messageId}`)
      console.log(`  bun run smoke:messages reaction ${event.messageId}`)
      console.log(`  bun run smoke:messages reaction-remove ${event.messageId}`)
      break
    }
    case 'status': {
      console.log(`\nstatus: ${event.status}\n  ${event.messageId}`)
      break
    }
    case 'unknown': {
      console.log(`\nunknown: ${event.field}`)
      break
    }
    default: {
      console.log(`\n${event.type}`)
    }
  }
  if ('errors' in event && event.errors.length > 0) {
    console.log(event.errors)
  }
  if (full) {
    const { raw: _raw, ...parsed } = event
    console.log(JSON.stringify(parsed, undefined, 2))
  }
}

async function handleRequest(request: Request): Promise<Response> {
  if (request.method === 'GET') {
    const query = Object.fromEntries(new URL(request.url).searchParams)
    const challenge = verifyChallenge({ query, verifyToken })
    console.log(challenge === undefined ? '\nWrong verify token' : '\nWebhook verified')
    return challenge === undefined
      ? new Response(undefined, { status: 403 })
      : new Response(challenge)
  }
  if (request.method !== 'POST') {
    return new Response(undefined, { status: 405 })
  }

  const rawBody = await request.text()
  const signature = request.headers.get('x-hub-signature-256')
  if (!verifySignature({ appSecret, rawBody, signature })) {
    console.log('\nInvalid signature: check that WS_APP_SECRET belongs to the app of the webhook')
    return new Response(undefined, { status: 401 })
  }

  for (const event of parseWebhook(JSON.parse(rawBody))) {
    printEvent(event)
  }
  return new Response()
}

if (appSecret === '') {
  console.error('Set WS_APP_SECRET to verify the signature of the webhooks')
  process.exit(1)
}
console.log(`Webhook on http://localhost:${port}/meta/webhook\nVerify token: ${verifyToken}`)

/** Bun starts a server with the default export. */
export default { fetch: handleRequest, port }
