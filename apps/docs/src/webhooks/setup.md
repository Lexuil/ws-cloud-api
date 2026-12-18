---
description: Verify and receive webhooks with Request and Response or Express, and the rules to follow
outline: deep
---

# Set up webhooks

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview)

Meta sends the messages of the users, the statuses of yours and the changes in your account to a URL of your server. `ws-cloud-api/webhooks` has what you need to receive them. It needs Node.js.

## Receive the events

::: code-group

```ts [Request and Response]
import { parseWebhook, verifyChallenge, verifySignature } from 'ws-cloud-api/webhooks'

export function GET(request: Request): Response {
  const query = Object.fromEntries(new URL(request.url).searchParams)
  const challenge = verifyChallenge({ query, verifyToken })

  return challenge === undefined
    ? new Response(undefined, { status: 403 })
    : new Response(challenge)
}

export async function POST(request: Request): Promise<Response> {
  const rawBody = await request.text()
  const signature = request.headers.get('x-hub-signature-256')

  if (!verifySignature({ rawBody, signature, appSecret })) {
    return new Response(undefined, { status: 401 })
  }

  for (const event of parseWebhook(JSON.parse(rawBody))) {
    await saveForLater(event)
  }
  return new Response()
}
```

```ts [Express]
import express from 'express'
import { parseWebhook, verifyChallenge, verifySignature } from 'ws-cloud-api/webhooks'

const app = express()

app.get('/webhook', (req, res) => {
  const challenge = verifyChallenge({ query: req.query, verifyToken })

  if (challenge === undefined) {
    res.sendStatus(403)
  } else {
    res.type('text/plain').send(challenge)
  }
})

// `express.raw` keeps the body as it was received, which the signature needs.
app.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const signature = req.get('x-hub-signature-256')

  if (!verifySignature({ rawBody: req.body, signature, appSecret })) {
    res.sendStatus(401)
    return
  }

  for (const event of parseWebhook(JSON.parse(req.body.toString()))) {
    await saveForLater(event)
  }
  res.sendStatus(200)
})

app.listen(3000)
```

:::

- `verifyChallenge` answers the `GET` request that Meta sends once, when you configure the URL. You choose the `verifyToken`.
- `verifySignature` checks that Meta sent the request. Use the body exactly as it was received: parsing it and converting it to JSON again makes the signature fail. The `appSecret` is in **App settings > Basic**.
- `parseWebhook` returns the events, and never throws on content that it does not know.

## Configure the app

In the [Meta App Dashboard](https://developers.facebook.com/apps), open **WhatsApp > Configuration**, set the URL and the verify token, and subscribe to the fields that you need. `messages` has the messages and their statuses. See the fields of the [account events](./account).

The account must also be [subscribed to the app](./subscriptions).

## Rules to follow

- **Process all the events.** One request can have many, also from different phone numbers. If you only handle one, compare `event.phoneNumberId`.
- **Ignore duplicates.** Meta can deliver an event more than once. Use `messageId` to detect it.
- **Answer fast** with a 200 status, and do the slow work later. If you do not, Meta sends the events again.
- **Identify the users with `userId`.** Meta can omit their phone number.

## Test it locally

Expose your local server with a tunnel, such as `cloudflared` or `ngrok`, and set its URL in the app. The [repository](https://github.com/Lexuil/ws-cloud-api/blob/main/CONTRIBUTING.md) has a server that prints what it receives.
