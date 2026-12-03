---
description: Check requests at runtime with ArkType, Zod or any Standard Schema library
---

# Validation

The types check the requests at compile time. To check them at runtime too, pass schemas from any library that supports [Standard Schema](https://standardschema.dev), such as Zod, Valibot or ArkType. Without `schemas`, there is no runtime validation.

## The ArkType preset

It covers the limits that Meta documents, such as the length of the buttons. ArkType is an optional peer dependency:

```sh
npm install arktype
```

```ts
import { WhatsAppClient } from 'ws-cloud-api'
import { schemas } from 'ws-cloud-api/arktype'

const whatsapp = new WhatsAppClient({
  token: 'ACCESS_TOKEN',
  phoneNumberId: 'PHONE_NUMBER_ID',
  schemas
})

const result = await whatsapp.messages.sendButtons({
  to: '573001234567',
  text: 'Choose one',
  buttons: [{ id: '1', title: 'This title is longer than 20 characters' }]
})

if (result.isErr() && result.error.code === 'VALIDATION_ERROR') {
  console.error(result.error.issues)
}
```

The issues can quote the data, so think twice before logging them.

## Your own schemas

Replace or add any of them. Schemas receive the final body, in Meta's format:

```ts
import { WhatsAppClient } from 'ws-cloud-api'
import { schemas } from 'ws-cloud-api/arktype'
import { z } from 'zod'

const whatsapp = new WhatsAppClient({
  token: 'ACCESS_TOKEN',
  phoneNumberId: 'PHONE_NUMBER_ID',
  schemas: {
    ...schemas,
    'messages.text': z.object({ text: z.object({ body: z.string().max(500) }) })
  }
})
```

A schema only accepts or rejects the body, which is sent without changes. This way, a schema that does not know a new field of Meta does not remove it.

| Name                                 | Operation                                                              |
| ------------------------------------ | ---------------------------------------------------------------------- |
| `messages.<type>`                    | Messages by their type, such as `messages.text` or `messages.template` |
| `messages.interactive.<type>`        | Interactive messages, such as `messages.interactive.button`            |
| `templates.create`, `templates.edit` | Templates                                                              |
| `flows.create`, `flows.update`       | Flows                                                                  |
| `profile.update`                     | Business profile                                                       |
| `qrCodes.save`                       | QR codes, when they are created and updated                            |

## Answers of a Flow

`parseFlowReply` validates [the answers of a Flow](./messages/flows#receive-the-answers) with your schema, and gives them a type.
