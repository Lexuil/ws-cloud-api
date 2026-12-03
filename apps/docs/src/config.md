---
description: Options of WhatsAppClient, environment variables, token rotation, several phone numbers, logs and endpoints that are not covered
outline: deep
---

# Configuration

## Options

```ts
import { WhatsAppClient } from 'ws-cloud-api'

const whatsapp = new WhatsAppClient({ token: 'ACCESS_TOKEN', phoneNumberId: 'PHONE_NUMBER_ID' })
```

| Option                    | Needed for                                                               |
| ------------------------- | ------------------------------------------------------------------------ |
| `token`                   | Everything. A string, or a function that returns it                      |
| `phoneNumberId`           | Messages, media, profile, QR codes and blocked users                     |
| `businessAccountId`       | Templates, Flows, the list of phone numbers and webhook subscriptions    |
| `appId`                   | Uploading template examples and managing tokens                          |
| `appSecret`               | Managing tokens. It also [signs the requests](#sign-the-requests)        |
| `apiVersion`              | Using another Graph API version. The default is `v26.0`                  |
| `timeoutMs`               | Changing the timeout. The default is 30 seconds, and 2 minutes for files |
| `retry`                   | [Repeating failed requests](./errors#retries). Off by default            |
| `schemas`                 | [Validating requests](./validation) before sending them                  |
| `onRequest`, `onResponse` | [Logs and metrics](#logs-and-metrics)                                    |
| `fetch`                   | Replacing the global `fetch`, for example in tests or to use a proxy     |

An operation that lacks one of the IDs returns a `CONFIG_ERROR` without calling Meta.

## Environment variables

The constructor does not read the environment. `fromEnv` does, and the options that you pass take precedence:

```ts
const whatsapp = WhatsAppClient.fromEnv({ timeoutMs: 10_000 })
```

| Variable             | Option              |
| -------------------- | ------------------- |
| `WS_TOKEN`           | `token`             |
| `WS_PHONE_NUMBER_ID` | `phoneNumberId`     |
| `WS_BUSINESS_ID`     | `businessAccountId` |
| `WS_APP_ID`          | `appId`             |
| `WS_APP_SECRET`      | `appSecret`         |
| `WS_CA_VERSION`      | `apiVersion`        |

It throws when there is no token.

## Rotate the token

A function is called before each request, so you do not need to create the client again when the token changes:

```ts
const whatsapp = new WhatsAppClient({
  token: async () => readTokenFromDatabase(),
  phoneNumberId: 'PHONE_NUMBER_ID'
})
```

See [Tokens](./admin/tokens) to inspect and renew them.

## Several phone numbers

`phone` returns a client with the same options for another phone number:

```ts
const support = whatsapp.phone('OTHER_PHONE_NUMBER_ID')

await support.messages.sendText({ to: '573001234567', text: 'Hello from support!' })
```

## Sign the requests

With `appSecret`, requests include an [`appsecret_proof`](https://developers.facebook.com/docs/graph-api/guides/secure-requests), so a stolen token is not enough to use your account. The token must belong to the same Meta app. Never use `appSecret` in a browser.

## Logs and metrics

The library does not write logs. The hooks receive the method, the path, the attempt, the duration and the status. They never receive tokens, phone numbers or message contents:

```ts
const whatsapp = new WhatsAppClient({
  token: 'ACCESS_TOKEN',
  onResponse: ({ method, path, status, durationMs }) => {
    console.log(method, path, status, durationMs)
  }
})
```

## Options of each call

The last parameter of every method accepts a `signal` to cancel the request and a `timeoutMs`:

```ts
await whatsapp.messages.sendText(
  { to: '573001234567', text: 'Hello!' },
  { signal: AbortSignal.timeout(5000) }
)
```

## Endpoints that are not covered

`request` calls any endpoint with the same authentication, errors and retries. The type of the response is not checked at runtime:

```ts
const result = await whatsapp.request<{ verified_name: string }>({
  method: 'GET',
  path: '/PHONE_NUMBER_ID',
  query: { fields: 'verified_name' }
})
```
