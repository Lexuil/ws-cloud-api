---
description: Buttons, lists, URL buttons, carousels and requests for information
outline: deep
---

# Interactive messages

The answers arrive in the [webhooks](../webhooks/messages) with the `id` that you set.

## Buttons

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-reply-buttons-messages)

```ts
await whatsapp.messages.sendButtons({
  to: '573001234567',
  text: 'Do you confirm your appointment?',
  buttons: [
    { id: 'confirm', title: 'Confirm' },
    { id: 'cancel', title: 'Cancel' }
  ],
  footer: 'Example Clinic'
})
```

![Message with buttons](./img/buttons.png)

Up to 3 buttons, with titles of up to 20 characters. The answer has `buttonReply` content.

## List

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-list-messages)

```ts
await whatsapp.messages.sendList({
  to: '573001234567',
  text: 'What do you need?',
  buttonText: 'See options',
  sections: [
    {
      title: 'Support',
      rows: [
        { id: 'order', title: 'My order', description: 'Where it is and when it arrives' },
        { id: 'return', title: 'Returns' }
      ]
    },
    { title: 'Sales', rows: [{ id: 'agent', title: 'Talk to someone' }] }
  ]
})
```

| Message                                  | Open list                                    |
| ---------------------------------------- | -------------------------------------------- |
| ![Message with a list](./img/list-1.png) | ![The options of the list](./img/list-2.png) |

Up to 10 rows in total. Titles have up to 24 characters, and descriptions up to 72. The answer has `listReply` content.

## Button with a URL

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-cta-url-messages)

```ts
await whatsapp.messages.sendCtaUrl({
  to: '573001234567',
  text: 'Your order is ready',
  buttonText: 'Track it',
  url: 'https://example.com/orders/1'
})
```

![Message with a button that opens a URL](./img/cta.png)

## Headers

Buttons, URL buttons and Flows accept a header with text, an image, a video or a document. Lists only accept text:

```ts
await whatsapp.messages.sendButtons({
  to: '573001234567',
  header: { type: 'image', image: { link: 'https://example.com/photo.jpg' } },
  text: 'Do you like it?',
  buttons: [{ id: 'yes', title: 'Yes' }]
})
```

## Carousel

[Meta documentation](https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-media-carousel-messages)

Between 2 and 10 cards with an image or a video. All of them have a button that opens a URL, or all of them have quick replies:

```ts
await whatsapp.messages.sendCarousel({
  to: '573001234567',
  text: 'Our plans',
  cards: [
    {
      media: { type: 'image', link: 'https://example.com/basic.jpg' },
      text: 'Basic',
      buttonText: 'See more',
      url: 'https://example.com/basic'
    },
    {
      media: { type: 'image', link: 'https://example.com/pro.jpg' },
      text: 'Pro',
      buttonText: 'See more',
      url: 'https://example.com/pro'
    }
  ]
})
```

## Ask for information

```ts
await whatsapp.messages.requestLocation({ to: '573001234567', text: 'Where are you?' })
await whatsapp.messages.requestContactInfo({
  recipient: 'US.13491208655302741918',
  text: 'Share your phone number so we can call you'
})
```

| Method               | Answer                                                                                    |
| -------------------- | ----------------------------------------------------------------------------------------- |
| `requestLocation`    | `location` content                                                                        |
| `requestContactInfo` | `contacts` content with the `contact_request` origin. Useful when you only have the BSUID |
| `requestAddress`     | `addressReply` content. Only for businesses in India and their users in India             |
