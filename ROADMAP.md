# Roadmap

## Pending tests against the real API

These features only have unit tests, which follow Meta's documentation. Test them with a test account before releasing `1.0.0`, and remove each line once it works.

Use the **Live** mode of the [playground](apps/playground/README.md) unless the line says otherwise. The `smoke:*` scripts run from `packages/ws-cloud-api`.

### Phone numbers, profile and users

- [ ] `phoneNumbers`: `list`, `get` and `getSettings`
- [ ] `phoneNumbers.updateSettings` with `user_identity_change`. Meta's guide calls the field `enable_identity_key_check`, and its reference calls it `enabled`. The library uses the first one.
- [ ] `phoneNumbers`: `requestCode`, `verifyCode`, `register`, `deregister`, `setPin` and `updateDisplayName`, with a number that can stop working
- [ ] `profile`: `get` and `update`
- [ ] `blockedUsers`: `list`, `block` and `unblock`
- [ ] `blockedUsers.block` with one valid user and one that did not write in the last 24 hours. Check the HTTP status of a partial failure.
- [ ] `qrCodes`: `list`, `create`, `update` and `delete`

### Flows

- [ ] `flows`: `list`, `get`, `create`, `update`, `updateJson`, `publish`, `deprecate` and `delete`
- [ ] `flows.getJson`. If the browser blocks it, use `bun run smoke:admin flow-json <flow ID>`.
- [ ] `flows`: `getPublicKey` and `setPublicKey`
- [ ] `decryptFlowRequest`, with a Flow that uses an endpoint. It needs a server.

### Account

- [ ] `account.get` with `health_status`, and `phoneNumbers.get` with `health_status`
- [ ] `account.getPricingAnalytics`, with and without `dimensions`. Meta can leave out the field when there is no data.
- [ ] `phoneNumbers`: `getAutomation` and `updateAutomation`. Check whether the fields that are left out are kept.

### Webhooks

- [ ] `webhooks`: `listApps`, `subscribe`, `unsubscribe`, `setPhoneNumberCallback` and `removePhoneNumberCallback`
- [ ] `webhooks`: `listAppSubscriptions`, `subscribeApp` and `unsubscribeApp`. They need the app secret, so run them on a server. Meta's reference does not list `whatsapp_business_account` as an object, but its WhatsApp guide does.
- [ ] Events about templates, Flows, phone numbers, the account and marketing preferences. Run `bun run smoke:webhook`, subscribe the app to the fields, and use the test button of the App Dashboard.

### Messages and templates

- [ ] `messages`: `sendProduct`, `sendProductList`, `sendProductCarousel` and `sendCatalog`. They need a catalog.
- [ ] `messages.requestAddress`. It needs a business and a user in India.
- [ ] `templates`: `create`, `edit`, `delete` and `deleteByName`
- [ ] `templates.list` with `name`, `category` and `language`. Check whether `name` matches a part of the name.
- [ ] `templates.searchLibrary`. Meta's guide uses `/message_template_library` without the ID of the account, and does not show the format of the response.
- [ ] `templates.createFromLibrary` with buttons. Meta's guide sends `library_template_button_inputs` as text, and its reference as a list.
- [ ] `callbackData` in a message, and in its status webhooks. Meta's current reference of messages does not list `biz_opaque_callback_data`.
- [ ] `tokens`: `exchange` and `createForSystemUser`. They need the app secret, so copy the code from the playground and run it on a server.

## Later

- Move Flows between accounts (`migrate_flows`)
- Commerce settings and the users assigned to an account
- Calls
- Groups
- Marketing Messages API
- Embedded Signup
