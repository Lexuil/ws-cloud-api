---
description: Register phone numbers and change their name, PIN and settings
outline: deep
---

# Phone numbers

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers)

`list` and `listAll` need `businessAccountId`. The other methods act on the `phoneNumberId` of the client. Use [`whatsapp.phone(id)`](../config#several-phone-numbers) for another one.

## Read

```ts
const all = await whatsapp.phoneNumbers.listAll()
const number = await whatsapp.phoneNumbers.get({
  fields: ['verified_name', 'status', 'quality_rating']
})
```

## Register a number

```ts
const { phoneNumbers } = whatsapp.phone('NEW_PHONE_NUMBER_ID')

// 1. Prove that the number is yours.
await phoneNumbers.requestCode({ method: 'SMS', language: 'en_US' })
await phoneNumbers.verifyCode(codeFromSms)

// 2. Use it with Cloud API.
await phoneNumbers.register({ pin: sixDigitPin })
```

Keep the PIN: Meta asks for it to register the number again. `setPin` changes it. Meta allows 10 registrations every 72 hours.

::: danger
After `phoneNumbers.deregister()`, the number stops sending and receiving messages until it is registered again.
:::

## Display name

```ts
await whatsapp.phoneNumbers.updateDisplayName('Example Store')
const review = await whatsapp.phoneNumbers.get({ fields: ['new_display_name', 'new_name_status'] })
```

Meta reviews the name, and the [`phoneNumberName` webhook](../webhooks/account) has the result. Once it is approved, register the number again within 14 days. Meta allows 10 changes in 30 days.

## Settings

```ts
const settings = await whatsapp.phoneNumbers.getSettings()
await whatsapp.phoneNumbers.updateSettings({
  user_identity_change: { enable_identity_key_check: true }
})
```

Meta accepts one setting in each request.

## Prompts and commands

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/conversational-components)

Prompts appear when a user opens a chat with the number, and commands when the user types `/`:

```ts
await whatsapp.phoneNumbers.updateAutomation({
  prompts: ['Track my order', 'Talk to an agent'],
  commands: [{ command_name: 'order', command_description: 'Track an order' }],
  enable_welcome_message: true
})

const automation = await whatsapp.phoneNumbers.getAutomation()
```

- Up to 4 prompts of 80 characters, and up to 30 commands. The names of the commands have up to 32 characters, without the `/`, and their descriptions up to 256. None can have emojis.
- Both arrive as [text messages](../webhooks/messages): the text of the prompt, or the command with its `/`.
- Meta does not document whether the fields that are left out are kept, so send all of them.
