---
description: Inspect, renew and create access tokens
---

# Tokens

These methods need `appId` and `appSecret`, so never use them in a browser.

## Inspect

```ts
const info = await whatsapp.tokens.inspect()

if (info.isOk()) {
  const { isValid, expiresAt, scopes } = info.value
}
```

A token that expired or was revoked is a successful result with `isValid: false`. Pass another token to inspect it instead of the one of the client.

## Renew

```ts
const renewed = await whatsapp.tokens.exchange({ isSystemUser: true })

if (renewed.isOk()) {
  await saveToken(renewed.value.token, renewed.value.expiresAt)
}
```

It exchanges a token that is still valid for one that lasts about 60 days. Leave out `isSystemUser` for the tokens of people. If the client has [a token function](../config#rotate-the-token), it uses the new one from the next request.

## Create one for a system user

[Meta documentation](https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens)

```ts
await whatsapp.tokens.createForSystemUser({
  systemUserId: 'SYSTEM_USER_ID',
  scopes: ['whatsapp_business_messaging', 'whatsapp_business_management']
})
```

The app must be installed for that user. With `neverExpires`, the token has no expiration date.
