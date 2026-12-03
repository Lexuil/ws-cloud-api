---
description: Replace the API of 0.19 with the one of 1.0, call by call
outline: deep
---

# Migrate from 0.19

Version 1.0 has a new API. The main changes are:

- `WsApi` is now `WhatsAppClient`, with the methods grouped in resources.
- Messages have flat parameters, without `data`.
- `parseWebhook` returns a list of events, instead of one.
- The library does not write logs, and does not validate at runtime unless you pass `schemas`.
- Node.js 22 or later is required.

## Client

```ts
// Before
const ws = new WsApi({ apiVersion: 'v24.0', businessId, phoneNumberId, token, logger })

// After
const whatsapp = new WhatsAppClient({ businessAccountId: businessId, phoneNumberId, token })
```

| 0.19                                | 1.0                                                       |
| ----------------------------------- | --------------------------------------------------------- |
| `new WsApi()` with the environment  | `WhatsAppClient.fromEnv()`                                |
| `defaultWsApi`                      | Create your own instance                                  |
| `businessId`                        | `businessAccountId`                                       |
| `logger`                            | [`onRequest` and `onResponse`](./config#logs-and-metrics) |
| A new client when the token changes | [`token` as a function](./config#rotate-the-token)        |
| `sendRequest`                       | `request`                                                 |
| `{ http }` in tests                 | The `fetch` option                                        |

## Messages

| 0.19                                                                        | 1.0                                                         |
| --------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `sendText({ to, message })`                                                 | `messages.sendText({ to, text })`                           |
| `sendContact({ to, contacts })`                                             | `messages.sendContacts({ to, contacts })`                   |
| `sendImage({ to, data: { link, caption } })`                                | `messages.sendImage({ to, media: { link }, caption })`      |
| `sendVideo({ to, data: { link, caption } })`                                | `messages.sendVideo({ to, media: { link }, caption })`      |
| `sendAudio({ to, data: { link } })`                                         | `messages.sendAudio({ to, media: { link } })`               |
| `sendDocument({ to, data: { link, filename } })`                            | `messages.sendDocument({ to, media: { link }, filename })`  |
| `sendFile({ to, data: { file, caption } })`                                 | `messages.sendFile({ to, file, caption })`                  |
| `sendButtonMessage({ to, data: { text, buttons } })`                        | `messages.sendButtons({ to, text, buttons })`               |
| `sendCTAButtonMessage({ to, data: { text, buttonText, url } })`             | `messages.sendCtaUrl({ to, text, buttonText, url })`        |
| `sendInteractiveListMessage({ to, data: { text, buttonText, list } })`      | `messages.sendList({ to, text, buttonText, sections })`     |
| `sendFlowMessage({ to, data: { text, parameters } })`                       | `messages.sendFlow({ to, text, buttonText, flowId, ... })`  |
| `sendTypingIndicator({ data: { messageId } })`                              | `messages.sendTypingIndicator(messageId)`                   |
| `sendTemplate`, `sendTextTemplate`, `sendMediaTemplate`, `sendFlowTemplate` | `messages.sendTemplate({ to, name, language, components })` |
| `sendAuthTemplate({ to, data: { name, language, code } })`                  | `messages.sendAuthTemplate({ to, name, language, code })`   |
| `sendMessageRequest({ body })`                                              | `messages.send(target, payload)`                            |

Media messages use `media: { id }` instead of `media: { link }` for a file that you uploaded.

### The result

Sends always return the ID of the message, so you do not need to check `'success' in response.value`:

```ts
// Before
const response = await ws.sendText({ to, message: text })
if (response.isErr() || 'success' in response.value) {
  return
}
const id = response.value.messages[0].id

// After
const result = await whatsapp.messages.sendText({ to, text })
if (result.isErr()) {
  return
}
const id = result.value.messageId
```

### Lists

`sectionTitle` is now `title`, and `listItems` is `rows`. Each row needs an `id`. Before, it was the title by default:

```ts
// Before
list: [{ sectionTitle: 'Options', listItems: [{ title: 'Sales', description: 'Buy something' }] }]

// After
sections: [
  { title: 'Options', rows: [{ id: 'Sales', title: 'Sales', description: 'Buy something' }] }
]
```

### Flows

| `parameters`                 | `sendFlow`   |
| ---------------------------- | ------------ |
| `flow_id`                    | `flowId`     |
| `flow_cta`                   | `buttonText` |
| `flow_token`                 | `flowToken`  |
| `mode`                       | `mode`       |
| `flow_action_payload.screen` | `screen`     |
| `flow_action_payload.data`   | `data`       |
| `flow_message_version`       | Not needed   |

### Templates

`language` is a string instead of `{ code }`, and it is next to `name`. The `components` do not change, and their types now include the `payload` of the quick replies:

```ts
// Before
await ws.sendTextTemplate({
  to,
  data: { name: 'order_shipped', language: { code: 'es' }, components }
})

// After
await whatsapp.messages.sendTemplate({ to, name: 'order_shipped', language: 'es', components })
```

## Media

| 0.19                       | 1.0                                                   |
| -------------------------- | ----------------------------------------------------- |
| `uploadMedia({ media })`   | `media.upload({ file })`                              |
| `getMediaUrl({ mediaId })` | `media.get(mediaId)`, with the URL in `url`           |
| `getMedia({ mediaUrl })`   | `media.download(mediaId)`, with the content in `file` |

There is no `UNSUPPORTED_MEDIA_TYPE` error. A file without a MIME type returns a `VALIDATION_ERROR`, and Meta rejects the formats that it does not support with an `API_ERROR`.

## Templates

| 0.19                                     | 1.0                                              |
| ---------------------------------------- | ------------------------------------------------ |
| `getTemplates({ fields, limit, after })` | `templates.list({ fields, limit, after })`       |
| Following `paging` by hand               | `templates.listAll({ fields })`                  |
| `value.response.data`                    | `value.templates`                                |
| `value.response.paging.cursors.after`    | `value.after`, which is missing on the last page |
| `createTemplate({ template })`           | `templates.create(template)`                     |
| `value.response.status`                  | `value.status`                                   |

Types have new names: `Category` is `TemplateCategory`, `Component` is `TemplateComponent`, and `templateFields` is `TemplateField`. `TemplateHeaderParameter` keeps its name. The components of `templates.create` use the uppercase types of Meta, such as `BODY`.

## Webhooks

`verifyWebhook` and `handleWebhook` are now functions of `ws-cloud-api/webhooks`, and do not need a client:

```ts
// Before
const { statusCode, body } = ws.verifyWebhook(query)
const result = await ws.handleWebhook(payload)

// After
const challenge = verifyChallenge({ query, verifyToken })
const isFromMeta = verifySignature({ rawBody, signature, appSecret })
const events = parseWebhook(JSON.parse(rawBody))
```

Review these changes in behavior:

- **Process all the events.** `handleWebhook` ignored everything after the first one.
- **Filter by phone number** if your app receives several. `handleWebhook` ignored the ones that were not in the configuration, and `parseWebhook` returns them all with their `phoneNumberId`.
- **The verify token is a parameter.** `WS_VERIFY_TOKEN` is not read from the environment.
- **Download the files** with `media.download(content.mediaId)`.
- **The phone number can be missing.** Use `from.userId` to identify the users.
- **Read the `unknown` content.** Messages that the library did not support arrived with the text `Unsupported message type`.

| `handleWebhook`                       | `parseWebhook`                                                                                |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `undefined`                           | An empty list, or `unknown` events                                                            |
| `type: 'message'`, `source: 'user'`   | `content.type: 'text'`, with `content.text`                                                   |
| `type: 'message'`, `source: 'button'` | `content.type: 'buttonReply'` with `content.id`, or `'templateButton'` with `content.payload` |
| `type: 'message'`, `source: 'list'`   | `content.type: 'listReply'`, with `content.id`                                                |
| `type: 'media'`, `blob`, `message`    | `content.type: 'image'` and the other files, with `content.mediaId` and `content.caption`     |
| `type: 'flowReply'`, `data`           | `content.type: 'flowReply'`, with `content.data`                                              |
| `type: 'reaction'`, `id`, `emoji`     | `content.type: 'reaction'`, with `content.messageId` and `content.emoji`                      |
| `type: 'statusUpdate'`, `userId`      | `type: 'status'`, with `recipient.phone` and `recipient.userId`                               |
| `from`, `id`                          | `event.from.phone`, `event.messageId`                                                         |

`WsRequest` does not exist. `parseWebhook` accepts `unknown`.

## Errors

Each method had its own code, such as `SEND_TEXT_MESSAGE_ERROR`. Now [the codes](./errors) are the same in all of them, and tell what happened. The details of Meta, which were lost, are in the error.

## Code that you can remove

| If you wrote                                       | Use                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| The verification of `X-Hub-Signature-256`          | [`verifySignature`](./webhooks/setup)                                      |
| The decryption of the requests of a Flow           | [`decryptFlowRequest`](./flows/endpoint)                                   |
| Requests to `template_analytics`                   | [`templates.getAnalytics`](./templates/manage#analytics)                   |
| The resumable upload of the examples of a template | [`uploads.create`](./templates/manage#with-an-image-a-video-or-a-document) |
| Requests to `debug_token` and `oauth/access_token` | [`tokens.inspect` and `tokens.exchange`](./admin/tokens)                   |
