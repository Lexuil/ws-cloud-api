---
description: Business profile, QR codes and blocked users
outline: deep
---

# Profile, QR codes and blocked users

These methods act on the `phoneNumberId` of the client.

## Business profile

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-profiles)

```ts
const profile = await whatsapp.profile.get()

await whatsapp.profile.update({
  about: 'Open from 8:00 to 18:00',
  email: 'hello@example.com',
  websites: ['https://example.com'],
  vertical: 'RETAIL'
})
```

Only the fields that are present change. To change the picture, upload it with `uploads.create`, which needs `appId`:

```ts
const upload = await whatsapp.uploads.create({ file, filename: 'logo.jpg' })

if (upload.isOk()) {
  await whatsapp.profile.update({ profile_picture_handle: upload.value.handle })
}
```

## QR codes

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/qr-codes)

They open a chat with your number and a text already written. Each number can have up to 2,000:

```ts
const created = await whatsapp.qrCodes.create({ message: 'I want to book a table', image: 'SVG' })

if (created.isOk()) {
  const { code, link, imageUrl } = created.value
  await whatsapp.qrCodes.update(code, 'I want to see the menu')
}
```

After an update, the code and the link stay the same. `list`, `listAll`, `get` and `delete` are also available.

## Blocked users

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/block-users)

```ts
const result = await whatsapp.blockedUsers.block([
  { phone: '573001234567' },
  { userId: 'US.13491208655302741918' }
])

if (result.isOk()) {
  console.log(result.value.succeeded.length, result.value.failed.length)
}
```

It can work for some users and not for others, so check `failed`. You can only block users that wrote to you in the last 24 hours, up to 1,000 in each call. `unblock` works in the same way, and `list` and `listAll` return the blocked users.
