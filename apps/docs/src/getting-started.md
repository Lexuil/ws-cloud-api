---
description: Install ws-cloud-api, send the first message and understand the 24-hour window
---

# Getting started

`ws-cloud-api` is a typed client for the [WhatsApp Cloud API](https://developers.facebook.com/documentation/business-messaging/whatsapp). It requires Node.js 22 or later. The client also works in browsers, Bun and other runtimes with `fetch`.

## Install

Version 1.0 is in beta, so install it with the `beta` tag:

::: code-group

```sh [npm]
npm install ws-cloud-api@beta
```

```sh [pnpm]
pnpm add ws-cloud-api@beta
```

```sh [yarn]
yarn add ws-cloud-api@beta
```

```sh [bun]
bun add ws-cloud-api@beta
```

:::

If you use `0.19.0-beta`, read the [migration guide](./migration).

## Send a message

You need an access token and a phone number ID. Both are in the [Meta App Dashboard](https://developers.facebook.com/apps), in **WhatsApp > API Setup**.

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

Methods return a [`neverthrow`](https://github.com/supermacro/neverthrow) `Result` instead of throwing. See [Errors](./errors).

A result without an error means that Meta accepted the message, not that the user received it. [Webhooks](./webhooks/messages#statuses) tell whether it was delivered.

## The 24-hour window

You can send any message to a user for 24 hours after their last message. Outside that window, WhatsApp only accepts [templates](./messages/templates), which Meta approves beforehand:

```ts
await whatsapp.messages.sendTemplate({ to: '573001234567', name: 'hello_world', language: 'en_US' })
```

## Next steps

- [Configure the client](./config)
- [Receive messages with webhooks](./webhooks/setup)
- [Teach the library to your coding agent](./agents)
- Try every method in the [playground](https://ws-cloud-api-playgorund.lexuil.com). Its simulator needs no account, and it shows the code, the request, the response and the webhooks of each operation
