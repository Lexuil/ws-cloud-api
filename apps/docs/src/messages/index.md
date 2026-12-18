---
description: Text, replies, recipients without a phone number, reactions, locations, contacts and read receipts
outline: deep
---

# Send messages

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages)

All the methods of `messages` that send something share the recipient, the reply and the result.

## Text

```ts
await whatsapp.messages.sendText({
  to: '573001234567',
  text: 'Read this: https://example.com',
  previewUrl: true
})
```

![Text message with a link preview](./img/text.png)

`previewUrl` shows a preview of the first link.

## Recipient

Use `to` for a phone number with country code, or `recipient` for the business-scoped user ID (BSUID) that you get in the webhooks. Some users do not share their phone number, so the BSUID can be the only way to write to them:

```ts
await whatsapp.messages.sendText({ recipient: 'US.13491208655302741918', text: 'Hello!' })
```

Authentication templates can only be sent to phone numbers.

## Reply to a message

`replyTo` quotes a previous message of the conversation:

```ts
await whatsapp.messages.sendText({
  to: '573001234567',
  text: 'Yes, we are open',
  replyTo: 'wamid.ID'
})
```

## Your own data

`callbackData` comes back in the [status webhooks](../webhooks/messages#statuses) of the message, for example to know which order it belongs to:

```ts
await whatsapp.messages.sendText({ to: '573001234567', text: 'Paid', callbackData: 'order-42' })
```

It has up to 512 characters. Do not put personal data in it.

## Result

| Field           | Content                                                                  |
| --------------- | ------------------------------------------------------------------------ |
| `messageId`     | Save it to match the [status webhooks](../webhooks/messages#statuses)    |
| `waId`          | WhatsApp ID of the user, which can differ from the phone number in `to`  |
| `userId`        | BSUID of the user. Only when the message was sent to a BSUID             |
| `messageStatus` | Only in templates: `accepted`, `held_for_quality_assessment` or `paused` |

## Read and typing

```ts
await whatsapp.messages.markAsRead('wamid.ID')
await whatsapp.messages.sendTypingIndicator('wamid.ID')
```

`markAsRead` shows the blue check marks on a received message and the ones before it. `sendTypingIndicator` does the same and shows that you are typing for up to 25 seconds, or until you reply.

## Reactions

```ts
await whatsapp.messages.sendReaction({ to: '573001234567', messageId: 'wamid.ID', emoji: '👍' })
await whatsapp.messages.removeReaction({ to: '573001234567', messageId: 'wamid.ID' })
```

## Location

```ts
await whatsapp.messages.sendLocation({
  to: '573001234567',
  latitude: 4.5981,
  longitude: -74.076,
  name: 'Plaza de Bolívar',
  address: 'Bogotá, Colombia'
})
```

## Contacts

```ts
await whatsapp.messages.sendContacts({
  to: '573001234567',
  contacts: [
    {
      name: { formatted_name: 'Ana Pérez', first_name: 'Ana' },
      phones: [{ phone: '+573001234567', type: 'Mobile' }]
    }
  ]
})
```

## Other messages

- [Media and files](./media)
- [Buttons, lists and carousels](./interactive)
- [Products](./products)
- [Flows](./flows)
- [Templates](./templates)

`send` sends any message in the format that Meta uses. The other methods are shortcuts for it:

```ts
await whatsapp.messages.send({ to: '573001234567' }, { type: 'text', text: { body: 'Hello!' } })
```
