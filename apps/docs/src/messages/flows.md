---
description: Send a Flow and validate its answers
---

# Flow messages

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/sendingaflow)

A [Flow](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows) is a form that opens inside WhatsApp. To create one from code, see [Manage Flows](../flows/manage).

## Send

```ts
await whatsapp.messages.sendFlow({
  to: '573001234567',
  text: 'Book your appointment',
  buttonText: 'Book',
  flowId: 'FLOW_ID',
  flowToken: 'session-1',
  screen: 'WELCOME',
  data: { name: 'Ana' }
})
```

- `flowId` can be replaced with `flowName`.
- `flowToken` is your identifier of the session. It comes back with the answers, which do not include the Flow ID.
- `screen` and `data` set the first screen and its initial values. For Flows whose endpoint chooses the first screen, use `action: 'data_exchange'` instead.
- `mode: 'draft'` sends a Flow that is not published, to test it.

## Receive the answers

They arrive in the webhook as `flowReply` content. Users can change the answers, so validate them with [any Standard Schema library](../validation):

```ts
import { parseFlowReply } from 'ws-cloud-api/webhooks'
import { z } from 'zod'

const appointment = z.object({ flow_token: z.string(), date: z.iso.date() })

if (event.type === 'message' && event.content.type === 'flowReply') {
  const answers = await parseFlowReply(event.content, appointment)

  if (answers.isOk()) {
    console.log(answers.value.date)
  }
}
```

Flows that exchange data while they are open need [an endpoint](../flows/endpoint).
