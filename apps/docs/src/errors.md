---
description: The Result of each method, the error codes, the categories of the errors from Meta and the retries
---

# Errors

Methods return a [`neverthrow`](https://github.com/supermacro/neverthrow) `Result`. Expected failures are never thrown:

```ts
const result = await whatsapp.messages.sendText({ to: '573001234567', text: 'Hello!' })

if (result.isErr()) {
  console.error(result.error.code, result.error.message)
}
```

| Code               | Meaning                                                        |
| ------------------ | -------------------------------------------------------------- |
| `API_ERROR`        | Meta rejected the request                                      |
| `NETWORK_ERROR`    | The connection failed                                          |
| `TIMEOUT`          | Meta did not answer in time                                    |
| `ABORTED`          | You aborted the request with a `signal`                        |
| `VALIDATION_ERROR` | The data is not valid, and nothing was sent                    |
| `INVALID_RESPONSE` | Meta answered with something unexpected                        |
| `CONFIG_ERROR`     | The client lacks a value, such as the token or `phoneNumberId` |

After a `NETWORK_ERROR` or a `TIMEOUT`, Meta may have processed the request.

## Errors from Meta

An `API_ERROR` keeps the details of Meta: `metaCode`, `metaSubcode`, `details`, `status` and `fbtraceId`, which Meta's support asks for. It also has a `category`, so you do not need to know [all the codes](https://developers.facebook.com/documentation/business-messaging/whatsapp/support/error-codes):

| Category          | What to do                                                                     |
| ----------------- | ------------------------------------------------------------------------------ |
| `auth`            | Check the access token and its permissions                                     |
| `account`         | Check the business account or the phone number: it is restricted or not set up |
| `rate_limit`      | Send more slowly                                                               |
| `window_closed`   | Send a [template](./messages/templates): the 24-hour window is closed          |
| `undeliverable`   | Nothing. This user cannot receive the message                                  |
| `temporary`       | Try again later                                                                |
| `invalid_request` | Fix the request                                                                |
| `other`           | Read `metaCode` and `details`                                                  |

```ts
if (result.isErr() && result.error.code === 'API_ERROR') {
  if (result.error.category === 'window_closed') {
    await whatsapp.messages.sendTemplate({
      to: '573001234567',
      name: 'follow_up',
      language: 'en_US'
    })
  }
}
```

The errors inside webhooks have the same categories.

## Retries

Retries are off by default. `retry` sets how many extra attempts to make. The wait doubles on each one:

```ts
const whatsapp = new WhatsAppClient({
  token: 'ACCESS_TOKEN',
  phoneNumberId: 'PHONE_NUMBER_ID',
  retry: { attempts: 2, baseDelayMs: 1000 }
})
```

- Reads are repeated after any temporary failure.
- Everything else is repeated only when Meta rejected it for exceeding a rate limit. A message is never sent again after a timeout or a server error, because the user could receive it twice.

If you retry on your own, `retryable` tells whether the same request can work later. Remember that a `temporary` error can hide a message that was sent.
