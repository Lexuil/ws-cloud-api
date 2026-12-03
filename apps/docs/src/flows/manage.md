---
description: Create, publish, change and retire Flows
outline: deep
---

# Manage Flows

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/flowsapi)

Listing and creating Flows needs `businessAccountId`. To send a Flow, see [Flow messages](../messages/flows).

## Create and publish

A new Flow is a draft. Meta saves its JSON even when it has errors, so check `validationErrors`:

```ts
const created = await whatsapp.flows.create({
  name: 'Appointments',
  categories: ['APPOINTMENT_BOOKING'],
  json: flowJson
})

if (created.isOk() && created.value.validationErrors.length === 0) {
  await whatsapp.flows.publish(created.value.flowId)
}
```

`json` accepts an object or text. See the [Flow JSON reference](https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/flowjson).

::: warning
A published Flow cannot be deleted, only deprecated.
:::

## Change

```ts
await whatsapp.flows.update('FLOW_ID', { name: 'Book an appointment' })
const updated = await whatsapp.flows.updateJson('FLOW_ID', flowJson)
const current = await whatsapp.flows.getJson('FLOW_ID')
```

## Read

```ts
const flows = await whatsapp.flows.listAll({ fields: ['name', 'status'] })
const flow = await whatsapp.flows.get('FLOW_ID', { fields: ['preview', 'health_status'] })
```

`preview` has a public page to try the Flow, and `health_status` says why it cannot be sent.

## Retire

```ts
await whatsapp.flows.deprecate('FLOW_ID') // Published: it can no longer be sent or opened
await whatsapp.flows.delete('FLOW_ID') // Only drafts
```

Flows that get data from your server need [an endpoint](./endpoint).
