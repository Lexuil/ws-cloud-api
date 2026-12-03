# Roadmap

## Pending tests against the real API

These features only have unit tests, which follow Meta's documentation. Test them with a test account before releasing `1.0.0`, and remove each line once it works.

Use the **API tester** of the [playground](apps/playground/README.md) unless the line says otherwise. The `smoke:*` scripts run from `packages/ws-cloud-api`.

### Phone numbers, profile and users

- [ ] `phoneNumbers`: `list`, `get` and `getSettings`
- [ ] `phoneNumbers.updateSettings` with `user_identity_change`. Meta's guide calls the field `enable_identity_key_check`, and its reference calls it `enabled`. The library uses the first one.
- [ ] `phoneNumbers`: `requestCode`, `verifyCode`, `register`, `deregister`, `setPin` and `updateDisplayName`, with a number that can stop working
- [ ] `profile`: `get` and `update`
- [ ] `blockedUsers`: `list`, `block` and `unblock`
- [ ] `blockedUsers.block` with one valid user and one that did not write in the last 24 hours. Check the HTTP status of a partial failure. The tester only blocks one user, so use a script.
- [ ] `qrCodes`: `list`, `create`, `update` and `delete`

### Flows

- [ ] `flows`: `list`, `get`, `create`, `update`, `updateJson`, `publish`, `deprecate` and `delete`
- [ ] `flows.getJson`. If the browser blocks it, use `bun run smoke:admin flow-json <flow ID>`.
- [ ] `flows`: `getPublicKey` and `setPublicKey`
- [ ] `decryptFlowRequest`, with a Flow that uses an endpoint. It needs a server.

### Webhooks

- [ ] `webhooks`: `listApps`, `subscribe`, `unsubscribe`, `setPhoneNumberCallback` and `removePhoneNumberCallback`
- [ ] Events about templates, Flows, phone numbers, the account and marketing preferences. Run `bun run smoke:webhook`, subscribe the app to the fields, and use the test button of the App Dashboard.

### Messages and templates

- [ ] `messages`: `sendProduct`, `sendProductList`, `sendProductCarousel` and `sendCatalog`. They need a catalog.
- [ ] `messages.requestAddress`. It needs a business and a user in India.
- [ ] `templates`: `create`, `edit`, `delete` and `deleteByName`
- [ ] `tokens`: `exchange` and `createForSystemUser`. They need the app secret, so use a script.

## Later

- Calls
- Groups
- Marketing Messages API
- Embedded Signup
