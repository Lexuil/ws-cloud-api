# ws-cloud-api

Typed client for the [WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp). Send messages and templates, manage media and handle webhooks.

> [!WARNING]
> Version 1.0 is in beta and can have breaking changes, so pin an exact version. If you use `0.19.0-beta`, read the [migration guide](https://ws-cloud-api.lexuil.com/migration).

## Install

```sh
npm install ws-cloud-api@beta
```

Requires Node.js 22 or later.

## Send messages

```ts
import { WhatsAppClient } from 'ws-cloud-api'

const whatsapp = new WhatsAppClient({ token: 'ACCESS_TOKEN', phoneNumberId: 'PHONE_NUMBER_ID' })

const result = await whatsapp.messages.sendText({ to: '573001234567', text: 'Hello!' })

if (result.isErr()) {
  console.error(result.error.code, result.error.message)
} else {
  console.log(result.value.messageId)
}
```

- `token` can also be a function, which is called before each request. Use it to rotate the token.
- `WhatsAppClient.fromEnv()` reads `WS_TOKEN`, `WS_PHONE_NUMBER_ID`, `WS_BUSINESS_ID`, `WS_APP_ID`, `WS_APP_SECRET` and `WS_CA_VERSION`.
- `appSecret` adds an `appsecret_proof` to the requests. The token must belong to the same Meta app.
- `whatsapp.phone('OTHER_ID')` returns a client for another phone number.
- `whatsapp.request()` calls endpoints that the library does not cover yet.

| Resource       | Methods                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `messages`     | `sendText`, `sendImage`, `sendVideo`, `sendAudio`, `sendDocument`, `sendFile`, `sendSticker`, `sendLocation`, `sendContacts`, `sendReaction`, `removeReaction`, `sendButtons`, `sendList`, `sendCtaUrl`, `sendCarousel`, `sendFlow`, `sendProduct`, `sendProductList`, `sendProductCarousel`, `sendCatalog`, `requestLocation`, `requestContactInfo`, `requestAddress`, `sendTemplate`, `sendAuthTemplate`, `send`, `markAsRead`, `sendTypingIndicator` |
| `media`        | `upload`, `get`, `download`, `delete`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `templates`    | `list`, `listAll`, `get`, `create`, `createFromLibrary`, `searchLibrary`, `edit`, `delete`, `deleteByName`, `getAnalytics`, `enableAnalytics`                                                                                                                                                                                                                                                                                                           |
| `uploads`      | `create`, for the media examples of templates. Needs `appId`                                                                                                                                                                                                                                                                                                                                                                                            |
| `tokens`       | `inspect`, `exchange`, `createForSystemUser`. Needs `appId` and `appSecret`                                                                                                                                                                                                                                                                                                                                                                             |
| `flows`        | `list`, `listAll`, `get`, `getJson`, `create`, `update`, `updateJson`, `publish`, `deprecate`, `delete`, `getPublicKey`, `setPublicKey`                                                                                                                                                                                                                                                                                                                 |
| `phoneNumbers` | `list`, `listAll`, `get`, `requestCode`, `verifyCode`, `register`, `deregister`, `setPin`, `updateDisplayName`, `getSettings`, `updateSettings`, `getAutomation`, `updateAutomation`                                                                                                                                                                                                                                                                    |
| `account`      | `get`, `getPricingAnalytics`                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `profile`      | `get`, `update`                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `blockedUsers` | `list`, `listAll`, `block`, `unblock`                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `qrCodes`      | `list`, `listAll`, `get`, `create`, `update`, `delete`                                                                                                                                                                                                                                                                                                                                                                                                  |
| `webhooks`     | `listApps`, `subscribe`, `unsubscribe`, `setPhoneNumberCallback`, `removePhoneNumberCallback`, `listAppSubscriptions`, `subscribeApp`, `unsubscribeApp`. The last three need `appId` and `appSecret`                                                                                                                                                                                                                                                    |

Some operations are hard to undo: a published Flow cannot be deleted, `phoneNumbers.deregister` stops the messages of the number, and `webhooks.unsubscribe` stops the webhooks of the account.

## Errors

Methods return a [`neverthrow`](https://github.com/supermacro/neverthrow) `Result` instead of throwing. Check `error.code` to know what happened:

| Code               | Meaning                                                        |
| ------------------ | -------------------------------------------------------------- |
| `API_ERROR`        | Meta rejected the request                                      |
| `NETWORK_ERROR`    | The connection failed                                          |
| `TIMEOUT`          | Meta did not answer in time                                    |
| `ABORTED`          | You aborted the request with a `signal`                        |
| `VALIDATION_ERROR` | The data does not match your schema, and nothing was sent      |
| `INVALID_RESPONSE` | Meta answered with something unexpected                        |
| `CONFIG_ERROR`     | The client lacks a value, such as the token or `phoneNumberId` |

An `API_ERROR` keeps Meta's details and adds a `category`:

```ts
if (result.isErr() && result.error.code === 'API_ERROR') {
  const { category, metaCode, details, fbtraceId } = result.error

  if (category === 'window_closed') {
    // More than 24 hours since the last message of the user: send a template instead.
  }
}
```

Retries are off by default. With `retry: { attempts: 2 }`, a message is sent again only when Meta rejected it for exceeding a rate limit, so it is never delivered twice.

## Validation

The types cover the requests at compile time. To also check them at runtime, pass schemas from any library that supports [Standard Schema](https://standardschema.dev), such as Zod or ArkType. The optional ArkType preset covers the limits that Meta documents and needs `npm install arktype`:

```ts
import { WhatsAppClient } from 'ws-cloud-api'
import { schemas } from 'ws-cloud-api/arktype'
import { z } from 'zod'

const whatsapp = new WhatsAppClient({
  token,
  phoneNumberId,
  schemas: {
    ...schemas,
    'messages.text': z.object({ text: z.object({ body: z.string().max(500) }) })
  }
})
```

Schemas receive the body in Meta's format. They only accept or reject it, so it is sent without changes.

## Webhooks

```ts
import { parseWebhook, verifyChallenge, verifySignature } from 'ws-cloud-api/webhooks'

// GET: Meta checks your endpoint once, when you configure it.
const challenge = verifyChallenge({ query, verifyToken })

// POST: use the body exactly as it was received, before parsing it.
const isFromMeta = verifySignature({
  rawBody,
  signature: headers['x-hub-signature-256'],
  appSecret
})

if (isFromMeta) {
  for (const event of parseWebhook(JSON.parse(rawBody))) {
    if (event.type === 'message' && event.content.type === 'text') {
      console.log(event.messageId, event.from.userId)
    }
    if (event.type === 'status' && event.status === 'failed') {
      console.log(event.messageId, event.errors)
    }
  }
}
```

- One request can contain many events, and from different phone numbers.
- Meta can deliver an event more than once. Use `messageId` to ignore duplicates.
- Meta can omit the phone number of the user. Use `from.userId` to identify them.
- Files are not downloaded for you: call `whatsapp.media.download(event.content.mediaId)`.
- `parseFlowReply(event.content, schema)` validates the answers of a Flow.
- A message can also be a change instead of something new: check the `edit`, `revoke` and `system` contents. `system` has the new phone number or ID of a user.
- Messages from groups have a `groupId`.
- `userPreference` tells that a user stopped or resumed your marketing messages.
- There are also events about templates (`templateStatus`, `templateQuality`, `templateCategory`), Flows (`flow`), phone numbers (`phoneNumberName`, `phoneNumberQuality`, `security`) and the account (`accountUpdate`, `accountReview`, `accountAlert`, `businessCapability`). Subscribe your app to their fields in the App Dashboard.
- Everything else arrives as `unknown`, with its content in `raw`.

## Flow endpoints

`ws-cloud-api/flows-endpoint` decrypts the requests that WhatsApp sends to the endpoint of a Flow, and encrypts your responses:

```ts
import { decryptFlowRequest } from 'ws-cloud-api/flows-endpoint'
import { verifySignature } from 'ws-cloud-api/webhooks'

if (!verifySignature({ rawBody, signature: headers['x-hub-signature-256'], appSecret })) {
  return respond(432)
}

const decrypted = decryptFlowRequest({ body: JSON.parse(rawBody), privateKey, passphrase })
if (decrypted.isErr()) {
  return respond(decrypted.error.code === 'DECRYPTION_ERROR' ? 421 : 500)
}

const { request, encryptResponse } = decrypted.value
switch (request.type) {
  case 'ping':
    return respond(200, encryptResponse({ data: { status: 'active' } }))
  case 'error':
    return respond(200, encryptResponse({ data: { acknowledged: true } }))
  case 'dataExchange':
    return respond(200, encryptResponse({ screen: 'NEXT_SCREEN', data: {} }))
  default:
    return respond(500)
}
```

Send the encrypted response as plain text, in less than 10 seconds.

## AI agents

The package includes a skill for coding agents. Link it to your project with `npx skills sync`. The docs are also in Markdown: start at [llms.txt](https://ws-cloud-api.lexuil.com/llms.txt), or read [how to use them](https://ws-cloud-api.lexuil.com/agents).

## Links

- [Documentation](https://ws-cloud-api.lexuil.com/)
- [Playground](https://ws-cloud-api-playgorund.lexuil.com/)
- [Changelog](https://github.com/Lexuil/ws-cloud-api/blob/main/CHANGELOG.md)

## License

[MIT](./LICENSE)

This project is not affiliated with or endorsed by Meta or WhatsApp.
