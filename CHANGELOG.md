# Changelog

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project follows [Semantic Versioning](https://semver.org/).

## Unreleased

## 1.0.0-beta.1 - 2026-12-18

### Added

- `account.get`, with the details and the health of the WhatsApp Business Account.
- `account.getPricingAnalytics`, with the number and the cost of the delivered messages.
- `phoneNumbers.getAutomation` and `phoneNumbers.updateAutomation`, for the prompts, the commands and the welcome message of a chat.
- `templates.searchLibrary` and `templates.createFromLibrary`, for the templates that Meta already wrote.
- The `name`, `category` and `language` filters of `templates.list` and `templates.listAll`.
- `callbackData` in every message, which comes back in its status webhooks.
- `webhooks.listAppSubscriptions`, `webhooks.subscribeApp` and `webhooks.unsubscribeApp`, for the webhook fields of the app.
- The `health_status` field of phone numbers.

## 1.0.0-beta.0 - 2026-12-18

To update from `0.19.0-beta`, follow the [migration guide](https://ws-cloud-api.lexuil.com/migration).

### Added

- `WhatsAppClient`, with methods grouped in `messages`, `media` and `templates`. `phone()` returns a client for another phone number, and `request()` calls endpoints that the library does not cover yet.
- Errors keep Meta's code, details and `fbtrace_id`, and have a `category` such as `window_closed` or `rate_limit`.
- Runtime validation with any Standard Schema library, and an ArkType preset in `ws-cloud-api/arktype`.
- Webhooks in `ws-cloud-api/webhooks`: `verifySignature`, `verifyChallenge`, `parseWebhook` and `parseFlowReply`.
- Replies to a message (`replyTo`) and messages to a business-scoped user ID (`recipient`).
- Timeouts, `AbortSignal`, optional retries, a token function, a custom `fetch` and the `onRequest` and `onResponse` hooks.
- Templates: `listAll`, `get`, `edit`, `delete`, `deleteByName`, `getAnalytics` and `enableAnalytics`, a `status` filter, and the types of carousels and limited-time offers.
- `uploads.create`, which returns the handle that templates with media need. It can continue an interrupted upload.
- `tokens.inspect`, `tokens.exchange` and `tokens.createForSystemUser`.
- A skill for coding agents, inside the package. Link it with `npx skills sync`.
- The `appId` and `appSecret` options. With `appSecret`, requests include an `appsecret_proof`.
- `decryptFlowRequest` in `ws-cloud-api/flows-endpoint`, to build the endpoint of a Flow.
- `messages.markAsRead` and `media.delete`.
- Messages: stickers, locations, reactions, carousels, products, product lists, catalogs, and requests for a location, an address or contact information.
- Webhooks: `location`, `contacts`, `order`, `product`, `addressReply`, `system`, `edit` and `revoke` contents, and the `groupId` of messages from groups.
- Templates: product headers, and the buttons for catalogs, products and contact information.
- `flows`, to create, edit, publish and retire Flows, and to set the key that encrypts their requests.
- `phoneNumbers`, `profile`, `blockedUsers` and `qrCodes`.
- `webhooks`, to choose the apps and URLs that receive them.
- Webhooks about templates, Flows, phone numbers, the account, and the marketing preferences of users.
- MIT license.

### Changed

- **Breaking:** `WhatsAppClient` replaces `WsApi`, and its methods have new names and parameters.
- **Breaking:** Sends return `{ messageId, waId, userId, messageStatus }` instead of Meta's response.
- **Breaking:** `parseWebhook` replaces `handleWebhook`. It returns a list of events and does not download files. Use `media.download`.
- **Breaking:** Template components use Meta's uppercase types, such as `BODY`, and the enums are now strings.
- **Breaking:** Environment variables are only read by `WhatsAppClient.fromEnv()`.
- **Breaking:** `arktype` is an optional peer dependency. Without `schemas` there is no runtime validation.
- **Breaking:** Node.js 22 or later is required.
- The default Graph API version is v26.0.

### Removed

- **Breaking:** The `logger` option. The library no longer writes logs.
- The `ofetch` dependency and the optional `pino` peer dependency.

### Fixed

- Webhooks with several entries, changes or messages lost everything after the first one.
- Webhooks without `metadata`, such as template status updates, threw an exception.
- A failed download of a file lost the whole message.
- The webhook verification accepted requests without a token when `WS_VERIFY_TOKEN` was not set.
- Flow messages had an invalid structure.
- Files sent as documents lost their caption.
- Logs contained phone numbers, message texts and one-time codes.
- The library could end the process after an unexpected error.
- Requests that need `phoneNumberId` or `businessAccountId` called Meta with `undefined` in the URL when it was not configured.

## Earlier versions

Versions up to `0.19.0-beta` were published without a changelog.
