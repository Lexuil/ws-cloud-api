---
description: Choose which apps and URLs receive the webhooks
---

# Subscriptions

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/override)

`whatsapp.webhooks` decides which apps and URLs receive the webhooks. To read them, use [`ws-cloud-api/webhooks`](./setup).

## Apps of the account

An app only receives the webhooks of the accounts that are subscribed to it. These methods need `businessAccountId`, and act on the app of the token:

```ts
const apps = await whatsapp.webhooks.listApps()
await whatsapp.webhooks.subscribe()
await whatsapp.webhooks.unsubscribe()
```

::: warning
`unsubscribe` stops the webhooks of the account in that app.
:::

## Fields of the app

The URL of the app and the fields that it receives, such as `messages` or `message_template_status_update`, are usually set in the App Dashboard. These methods do the same, with the token of the app, so they need `appId` and `appSecret`. **Use them only on a server.**

```ts
const subscriptions = await whatsapp.webhooks.listAppSubscriptions()

await whatsapp.webhooks.subscribeApp({
  callbackUrl: 'https://example.com/webhook',
  verifyToken,
  fields: ['messages', 'flows']
})

await whatsapp.webhooks.unsubscribeApp(['flows'])
```

Meta first sends a request to verify the URL, which must answer with [`verifyChallenge`](./setup). `subscribeApp` adds fields without removing the others.

::: warning
`unsubscribeApp()` without fields stops all the WhatsApp webhooks of the app.
:::

## Another URL

By default, the webhooks go to the URL of the app. You can use another one for an account or for a phone number, for example in a staging environment:

```ts
const callback = { callbackUrl: 'https://staging.example.com/webhook', verifyToken }

await whatsapp.webhooks.subscribe(callback) // The account
await whatsapp.webhooks.setPhoneNumberCallback(callback) // The phone number
```

Meta uses the URL of the phone number, then the one of the account, and then the one of the app. The events about templates and the account always go to the URL of the app.

To go back to the previous URL:

```ts
await whatsapp.webhooks.subscribe() // Without a callback, it removes the one of the account
await whatsapp.webhooks.removePhoneNumberCallback()
```
