---
description: Send templates with variables, media, buttons and one-time codes
outline: deep
---

# Template messages

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview)

Templates are the only messages allowed outside the 24-hour window. Meta approves them beforehand. To create them from code, see [Manage templates](../templates/manage).

```ts
await whatsapp.messages.sendTemplate({ to: '573001234567', name: 'hello_world', language: 'en_US' })
```

## Variables

`components` has the values of the variables, in the format that Meta uses:

```ts
await whatsapp.messages.sendTemplate({
  to: '573001234567',
  name: 'order_shipped',
  language: 'en_US',
  components: [
    {
      type: 'header',
      parameters: [{ type: 'image', image: { link: 'https://example.com/box.jpg' } }]
    },
    {
      type: 'body',
      parameters: [
        { type: 'text', text: 'Ana' },
        { type: 'text', text: 'A-1234' }
      ]
    }
  ]
})
```

When the template uses named variables, add their `parameter_name`:

```ts
await whatsapp.messages.sendTemplate({
  to: '573001234567',
  name: 'order_shipped_named',
  language: 'en_US',
  components: [
    { type: 'body', parameters: [{ type: 'text', parameter_name: 'customer', text: 'Ana' }] }
  ]
})
```

## Buttons

`index` is the position of the button in the template, starting at 0. The `payload` of a quick reply comes back in the webhook as `templateButton` content:

```ts
await whatsapp.messages.sendTemplate({
  to: '573001234567',
  name: 'appointment_reminder',
  language: 'en_US',
  components: [
    {
      type: 'button',
      sub_type: 'quick_reply',
      index: 0,
      parameters: [{ type: 'payload', payload: 'confirm:1234' }]
    },
    {
      type: 'button',
      sub_type: 'url',
      index: 1,
      parameters: [{ type: 'text', text: 'appointments/1234' }]
    }
  ]
})
```

## One-time codes

```ts
await whatsapp.messages.sendAuthTemplate({
  to: '573001234567',
  name: 'login_code',
  language: 'en_US',
  code: '123456'
})
```

The template must be of the `AUTHENTICATION` category and have a button to copy the code.
