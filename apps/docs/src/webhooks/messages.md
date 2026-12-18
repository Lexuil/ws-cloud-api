---
description: Events of received messages, their contents and the statuses of sent messages
outline: deep
---

# Messages and statuses

These events belong to a phone number, and have its `phoneNumberId`. All the events have `raw`, with the content that Meta sent.

```ts
import { parseWebhook } from 'ws-cloud-api/webhooks'

for (const event of parseWebhook(payload)) {
  switch (event.type) {
    case 'message':
      console.log(event.messageId, event.content.type)
      break
    case 'status':
      console.log(event.messageId, event.status)
      break
    default:
      break
  }
}
```

## Messages

| Field       | Content                                                                         |
| ----------- | ------------------------------------------------------------------------------- |
| `messageId` | Use it to reply, to react, to mark the message as read and to ignore duplicates |
| `timestamp` | When the user sent it                                                           |
| `from`      | The user: `userId`, `phone`, `name` and `username`. All of them are optional    |
| `content`   | What the user sent. Its `type` tells which fields it has                        |
| `context`   | The message that the user replies to, and whether it was forwarded              |
| `referral`  | The ad that brought the user                                                    |
| `groupId`   | Only in messages from groups                                                    |

```ts
if (event.type === 'message') {
  const { content } = event

  switch (content.type) {
    case 'text':
      console.log(content.text)
      break
    case 'buttonReply':
    case 'listReply':
      console.log(content.id)
      break
    case 'image':
    case 'document':
      await whatsapp.media.download(content.mediaId)
      break
    default:
      break
  }
}
```

| `content.type`                                   | What the user did                                                                    |
| ------------------------------------------------ | ------------------------------------------------------------------------------------ |
| `text`                                           | Wrote a message                                                                      |
| `image`, `video`, `audio`, `document`, `sticker` | Sent a file. [Download it](../messages/media#download-a-file) with its `mediaId`     |
| `location`, `contacts`                           | Shared a location or contacts, also after you asked for them                         |
| `buttonReply`, `listReply`                       | Tapped a button or chose a row. `id` is the one that you set                         |
| `templateButton`                                 | Tapped a quick reply of a template. `payload` is the one that you set                |
| `flowReply`                                      | Finished a Flow. [Validate the answers](../messages/flows#receive-the-answers)       |
| `addressReply`                                   | Answered `requestAddress`                                                            |
| `order`, `product`                               | Sent their cart or asked about a product                                             |
| `reaction`                                       | Reacted to a message. Without `emoji`, they removed the reaction                     |
| `system`                                         | Changed their phone number or their ID                                               |
| `edit`, `revoke`                                 | Edited or deleted a message. Only in numbers that also use the WhatsApp Business app |
| `unsupported`                                    | Sent something that WhatsApp does not give to businesses                             |
| `unknown`                                        | Sent something that the library does not cover yet. Read it from `raw`               |

Files are not downloaded for you, so a failed download does not lose the message.

## Statuses

They tell what happened with the messages that you sent:

```ts
if (event.type === 'status' && event.status === 'failed') {
  for (const error of event.errors) {
    console.error(event.messageId, error.metaCode, error.category)
  }
}
```

- `status` is `sent`, `delivered`, `read`, `played` (voice messages) or `failed`. Meta can add others.
- The events can arrive out of order: do not replace `read` with `delivered`.
- `errors` have the same categories as [the ones of the requests](../errors#errors-from-meta).
- `pricing` tells whether the message is billable, and its category.
- `callbackData` is the one that you sent with [the message](../messages/#your-own-data).

## Marketing preferences

The `user_preferences` field sends a `userPreference` event when a user stops or resumes your marketing messages:

```ts
if (event.type === 'userPreference' && event.preference === 'stop') {
  console.log(event.user.userId)
}
```

## Other events

- `error` reports a problem that is not related to one message.
- `unknown` has what the library does not cover, with its `field` and its `raw` content.
- The rest are [account events](./account).
