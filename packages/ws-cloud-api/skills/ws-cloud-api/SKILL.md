---
name: ws-cloud-api
description: Use the ws-cloud-api npm package, a typed client for Meta's WhatsApp Cloud API. Use when code imports ws-cloud-api, or when a TypeScript or JavaScript project that has it must send WhatsApp messages, templates, media or Flows, receive WhatsApp webhooks, handle errors from Meta, manage templates, phone numbers or tokens, or migrate from WsApi (0.19) to WhatsAppClient (1.0).
license: MIT
---

# ws-cloud-api

This skill covers version 1.0, including its betas. Check the installed version first: 0.19 and earlier export `WsApi` instead of `WhatsAppClient`, and need the [migration guide](https://ws-cloud-api.lexuil.com/migration.md).

Do not guess names or fields. The types of the installed package are the source of truth (`node_modules/ws-cloud-api/dist/*.d.mts`), and the pages at the end explain each area. The names in the parameters of the library are its own (`text`, `buttonText`), but template components, contacts and settings use Meta's format (`sub_type`, `formatted_name`).

## Entry points

| Import                        | Content                                                                      | Runs in     |
| ----------------------------- | ---------------------------------------------------------------------------- | ----------- |
| `ws-cloud-api`                | `WhatsAppClient` and the types                                               | Any runtime |
| `ws-cloud-api/webhooks`       | `verifyChallenge`, `verifySignature`, `parseWebhook`, `parseFlowReply`       | Node.js     |
| `ws-cloud-api/flows-endpoint` | `decryptFlowRequest`                                                         | Node.js     |
| `ws-cloud-api/arktype`        | `schemas`, optional validation of the requests. It needs `arktype` installed | Any runtime |

## Send

```ts
import { WhatsAppClient } from 'ws-cloud-api'

// Reads WS_TOKEN, WS_PHONE_NUMBER_ID, WS_BUSINESS_ID, WS_APP_ID, WS_APP_SECRET and WS_CA_VERSION.
const whatsapp = WhatsAppClient.fromEnv()

const result = await whatsapp.messages.sendButtons({
  to: '573001234567',
  text: 'Do you confirm your appointment?',
  buttons: [
    { id: 'confirm', title: 'Confirm' },
    { id: 'cancel', title: 'Cancel' }
  ]
})

if (result.isErr()) {
  console.error(result.error.code, result.error.message)
} else {
  console.log(result.value.messageId)
}
```

- `new WhatsAppClient({ token, phoneNumberId })` does not read the environment. `token` can be a function, to rotate it.
- `whatsapp.phone(id)` returns a client for another phone number.
- The resources are `messages`, `media`, `templates`, `uploads`, `flows`, `account`, `phoneNumbers`, `profile`, `blockedUsers`, `qrCodes`, `webhooks` and `tokens`. `whatsapp.request()` calls the endpoints that they do not cover.

## Errors

Methods return a `neverthrow` `Result` and do not throw, so a `try`/`catch` around them catches nothing. Always check `isErr()`: an ignored result is an ignored failure.

```ts
if (result.isErr() && result.error.code === 'API_ERROR') {
  if (result.error.category === 'window_closed') {
    await whatsapp.messages.sendTemplate({
      to: '573001234567',
      name: 'follow_up',
      language: 'en_US'
    })
  }
}
```

- `code` is `API_ERROR`, `NETWORK_ERROR`, `TIMEOUT`, `ABORTED`, `VALIDATION_ERROR`, `INVALID_RESPONSE` or `CONFIG_ERROR`.
- An `API_ERROR` also has `category`, `metaCode`, `details` and `fbtraceId`. Decide with `category`, not with the text of the message.

## Receive webhooks

```ts
import { parseWebhook, verifyChallenge, verifySignature } from 'ws-cloud-api/webhooks'

export function GET(request: Request): Response {
  const query = Object.fromEntries(new URL(request.url).searchParams)
  const challenge = verifyChallenge({ query, verifyToken })
  return challenge === undefined
    ? new Response(undefined, { status: 403 })
    : new Response(challenge)
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text()
  const signature = request.headers.get('x-hub-signature-256')
  if (!verifySignature({ rawBody, signature, appSecret })) {
    return new Response(undefined, { status: 401 })
  }

  for (const event of parseWebhook(JSON.parse(rawBody))) {
    if (event.type === 'message' && event.content.type === 'buttonReply') {
      await saveForLater(event.messageId, event.from.userId, event.content.id)
    }
    if (event.type === 'status' && event.status === 'failed') {
      await saveFailure(event.messageId, event.errors)
    }
  }
  return new Response()
}
```

## Rules

1. **A successful send is not a delivery.** It means that Meta accepted the message. Save `messageId` and match it with the `status` events, which also tell the failures, such as a closed window.
2. **Outside the 24 hours after the last message of the user, only templates are delivered.** Do not start a conversation with `sendText`.
3. **Never send again after a `TIMEOUT`, a `NETWORK_ERROR` or a 5xx.** The user could get the message twice. Do not wrap the client in a retry helper: its `retry` option only repeats the sends that are safe to repeat.
4. **Process every event of a webhook.** One request can have many, also from different phone numbers. Do not read only the first one.
5. **Verify the signature with the raw body**, before any JSON parser. In Express, use `express.raw({ type: 'application/json' })` in that route.
6. **Ignore repeated events.** Meta can deliver them more than once and out of order. Use `messageId`, and do not replace `read` with `delivered`.
7. **Answer the webhook fast** with a 200, and do the slow work later.
8. **Identify users with `event.from.userId`, and treat `event.from.phone` as optional.** Meta can omit the phone number. To write to a user without one, use `recipient: userId` instead of `to`.
9. **Keep secrets on the server.** Never use `appSecret` in a browser. Do not log tokens, phone numbers, message contents or one-time codes.
10. **Validate what users send**, such as the answers of a Flow with `parseFlowReply(event.content, schema)`, which is asynchronous and accepts any Standard Schema.
11. **Ask before running code that calls the real API.** Messages reach real people and cost money. `flows.publish`, `templates.enableAnalytics` and deletions cannot be undone, and `phoneNumbers.deregister` and `webhooks.unsubscribe` stop the service.

## Test without calling Meta

Pass a `fetch` that answers what Meta would:

```ts
const requests: unknown[] = []
const whatsapp = new WhatsAppClient({
  token: 'TOKEN',
  phoneNumberId: 'PHONE_NUMBER_ID',
  fetch: async (_url, init) => {
    requests.push(JSON.parse(String(init?.body)))
    return Response.json({
      messaging_product: 'whatsapp',
      contacts: [{ input: '573001234567', wa_id: '573001234567' }],
      messages: [{ id: 'wamid.TEST' }]
    })
  }
})
```

To see the exact request of any method and the webhooks of its answers, use the simulator of the [playground](https://ws-cloud-api-playgorund.lexuil.com).

## Documentation

Read the page of the area before writing its code. If they are not available, use the types.

| Task                                                     | Page                                                      |
| -------------------------------------------------------- | --------------------------------------------------------- |
| Client options, several numbers, logs                    | https://ws-cloud-api.lexuil.com/config.md                 |
| Error categories and retries                             | https://ws-cloud-api.lexuil.com/errors.md                 |
| Validate requests at runtime                             | https://ws-cloud-api.lexuil.com/validation.md             |
| Text, replies, reactions, locations, contacts            | https://ws-cloud-api.lexuil.com/messages/index.md         |
| Images, videos, audios, documents, uploads and downloads | https://ws-cloud-api.lexuil.com/messages/media.md         |
| Buttons, lists, carousels, requests for information      | https://ws-cloud-api.lexuil.com/messages/interactive.md   |
| Products and catalogs                                    | https://ws-cloud-api.lexuil.com/messages/products.md      |
| Send templates and one-time codes                        | https://ws-cloud-api.lexuil.com/messages/templates.md     |
| Send Flows and read their answers                        | https://ws-cloud-api.lexuil.com/messages/flows.md         |
| Receive webhooks, with an example for Express            | https://ws-cloud-api.lexuil.com/webhooks/setup.md         |
| Contents of the messages and statuses                    | https://ws-cloud-api.lexuil.com/webhooks/messages.md      |
| Events about templates, numbers and the account          | https://ws-cloud-api.lexuil.com/webhooks/account.md       |
| Choose the URL of the webhooks                           | https://ws-cloud-api.lexuil.com/webhooks/subscriptions.md |
| Create, edit and delete templates, and the library       | https://ws-cloud-api.lexuil.com/templates/manage.md       |
| Create and publish Flows                                 | https://ws-cloud-api.lexuil.com/flows/manage.md           |
| Server of a Flow that exchanges data                     | https://ws-cloud-api.lexuil.com/flows/endpoint.md         |
| Details, health and costs of the account                 | https://ws-cloud-api.lexuil.com/admin/account.md          |
| Register and configure phone numbers, prompts, commands  | https://ws-cloud-api.lexuil.com/admin/phone-numbers.md    |
| Profile, QR codes and blocked users                      | https://ws-cloud-api.lexuil.com/admin/profile.md          |
| Inspect and renew tokens                                 | https://ws-cloud-api.lexuil.com/admin/tokens.md           |
| Replace `WsApi`                                          | https://ws-cloud-api.lexuil.com/migration.md              |
