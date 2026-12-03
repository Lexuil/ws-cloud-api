---
description: List, create, edit and delete templates, upload their examples and read their analytics
outline: deep
---

# Manage templates

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-management)

These methods need `businessAccountId`. To send a template, see [Template messages](../messages/templates).

## List

```ts
const all = await whatsapp.templates.listAll({
  fields: ['name', 'status', 'language'],
  status: 'APPROVED'
})

const page = await whatsapp.templates.list({ limit: 20 })
if (page.isOk() && page.value.after !== undefined) {
  await whatsapp.templates.list({ limit: 20, after: page.value.after })
}
```

With `fields`, the type of the result only has those fields and the ID. `templates.get` returns one template by its ID.

## Create

```ts
const created = await whatsapp.templates.create({
  name: 'order_shipped',
  language: 'en_US',
  category: 'UTILITY',
  components: [
    {
      type: 'BODY',
      text: 'Hi {{1}}, your order {{2}} is on its way.',
      example: { body_text: [['Ana', 'A-1234']] }
    },
    {
      type: 'BUTTONS',
      buttons: [{ type: 'URL', text: 'Track it', url: 'https://example.com/track' }]
    }
  ]
})
```

Meta reviews the template. The [`templateStatus` webhook](../webhooks/account) tells whether it was approved, or why it was rejected.

### With an image, a video or a document

The header needs an example, which is uploaded with `uploads.create`. It needs `appId`:

```ts
const upload = await whatsapp.uploads.create({ file, filename: 'box.jpg' })

if (upload.isOk()) {
  await whatsapp.templates.create({
    name: 'order_shipped_image',
    language: 'en_US',
    category: 'UTILITY',
    components: [
      { type: 'HEADER', format: 'IMAGE', example: { header_handle: [upload.value.handle] } },
      { type: 'BODY', text: 'Your order is on its way.' }
    ]
  })
}
```

With [`retry`](../errors#retries), an interrupted upload continues from where it stopped.

## Edit

The components replace all the existing ones, and Meta reviews the template again:

```ts
await whatsapp.templates.edit('TEMPLATE_ID', {
  components: [{ type: 'BODY', text: 'Your order is ready.' }]
})
```

Only approved, rejected and paused templates can be edited. Approved ones can be edited once a day, and 10 times in 30 days.

## Delete

```ts
await whatsapp.templates.delete(['TEMPLATE_ID'])
await whatsapp.templates.deleteByName('order_shipped')
```

`deleteByName` deletes the template **in all languages**. After deleting an approved template, its name cannot be used again for 30 days.

## Analytics

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/analytics#template-analytics)

```ts
const analytics = await whatsapp.templates.getAnalytics({
  templateIds: ['TEMPLATE_ID'],
  start: '2026-11-01',
  end: '2026-11-30'
})
```

It returns the metrics of each day, from up to 90 days ago. It fails with the `metaCode` 200007 until the account enables them, with `templates.enableAnalytics()` or in WhatsApp Manager. **They cannot be disabled afterwards.**
