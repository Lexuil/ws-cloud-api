import type { Field } from './define'

import { message, withArguments } from './define'
import { CATALOG_ID, DOCUMENT, FLOW_ID, IMAGE, IMAGE_2, RECEIVED_MESSAGE_ID } from './samples'

const body: Field = { key: 'text', kind: 'text', label: 'Text', max: 1024, multiline: true }
const footer: Field = { key: 'footer', kind: 'text', label: 'Footer', max: 60, optional: true }
const header: Field = { key: 'header', kind: 'header', label: 'Header', optional: true }
const caption: Field = {
  key: 'caption',
  kind: 'text',
  label: 'Caption',
  max: 1024,
  multiline: true,
  optional: true
}
const media: Field = { key: 'media', kind: 'media', label: 'File' }
const filename: Field = {
  hint: 'The name that the user sees.',
  key: 'filename',
  kind: 'text',
  label: 'File name',
  optional: true
}
const buttonText: Field = { key: 'buttonText', kind: 'text', label: 'Button', max: 20 }
const catalogId: Field = { key: 'catalogId', kind: 'text', label: 'Catalog ID', mono: true }
const receivedMessage: Field = {
  hint: 'It must come from the user.',
  key: 'messageId',
  kind: 'text',
  label: 'Message ID',
  lookup: 'receivedMessages',
  mono: true
}

const replyButtons: Field = {
  fields: [
    { key: 'title', kind: 'text', label: 'Title', max: 20 },
    {
      hint: 'You get it in the webhook.',
      key: 'id',
      kind: 'text',
      label: 'ID',
      max: 256,
      mono: true
    }
  ],
  itemLabel: 'button',
  key: 'buttons',
  kind: 'list',
  label: 'Buttons',
  maxItems: 3
}

const catalogNote = 'Needs a catalog connected to the account.'

const contentMessages = [
  message('sendText', {
    docs: 'messages/text-messages',
    examples: {
      Simple: { text: 'Hello! 👋' },
      Formatted: {
        text: '*Your order is ready*\n\n- 1 _cappuccino_\n- 2 croissants\n\nShow this code: ```A-1234```'
      },
      'Link preview': { previewUrl: true, text: 'Read the guide: https://ws-cloud-api.lexuil.com/' }
    },
    fields: [
      { ...body, hint: '*bold*, _italic_, ~strikethrough~ and ```code```', max: 4096 },
      {
        key: 'previewUrl',
        kind: 'switch',
        label: 'Show a preview of the first link',
        optional: true
      }
    ],
    summary: 'A message with text, formatting and links.',
    title: 'Text'
  }),
  message('sendImage', {
    docs: 'messages/image-messages',
    examples: { Photo: { caption: 'Fresh from the oven', media: { link: IMAGE_2 } } },
    fields: [{ ...media, hint: 'JPEG, PNG or static WebP, up to 5 MB.' }, caption],
    summary: 'A photo from a public link or from a file that you uploaded.',
    title: 'Image'
  }),
  message('sendVideo', {
    docs: 'messages/video-messages',
    examples: {
      Video: { caption: 'How we make it', media: { link: 'https://example.com/video.mp4' } }
    },
    fields: [{ ...media, hint: 'MP4 or 3GP with H.264 and AAC, up to 16 MB.' }, caption],
    note: 'The example link does not exist. Use your own in live mode.',
    summary: 'A video from a public link or from a file that you uploaded.',
    title: 'Video'
  }),
  message('sendAudio', {
    docs: 'messages/audio-messages',
    examples: {
      'Voice message': { media: { link: 'https://example.com/voice.ogg' }, voice: true },
      Music: { media: { link: 'https://example.com/song.mp3' } }
    },
    fields: [
      { ...media, hint: 'AAC, AMR, MP3, M4A or OGG with Opus, up to 16 MB.' },
      {
        hint: 'Needs an OGG file with the Opus codec.',
        key: 'voice',
        kind: 'switch',
        label: 'Send as a voice message',
        optional: true
      }
    ],
    note: 'The example links do not exist. Use your own in live mode.',
    summary: 'An audio file or a voice message.',
    title: 'Audio'
  }),
  message('sendDocument', {
    docs: 'messages/document-messages',
    examples: {
      Receipt: {
        caption: 'Thanks for your visit',
        filename: 'receipt.pdf',
        media: { link: DOCUMENT }
      }
    },
    fields: [{ ...media, hint: 'PDF, Office or text files, up to 100 MB.' }, filename, caption],
    summary: 'A file that the user can download.',
    title: 'Document'
  }),
  message('sendFile', {
    docs: 'business-phone-numbers/media',
    examples: { 'A text file': { file: new File(['Hello'], 'hello.txt', { type: 'text/plain' }) } },
    fields: [
      { hint: 'Its type decides the kind of message.', key: 'file', kind: 'file', label: 'File' },
      filename,
      caption
    ],
    summary: 'Uploads a file of yours and sends it. Look at the two requests below.',
    title: 'Upload and send'
  }),
  message('sendSticker', {
    docs: 'messages/sticker-messages',
    examples: { Sticker: { media: { link: 'https://example.com/sticker.webp' } } },
    fields: [{ ...media, hint: 'WebP, up to 100 KB, or 500 KB when it is animated.' }],
    note: 'The example link does not exist. Use your own in live mode.',
    summary: 'A static or animated sticker.',
    title: 'Sticker'
  }),
  message('sendLocation', {
    docs: 'messages/location-messages',
    examples: {
      Place: {
        address: 'Bogotá, Colombia',
        latitude: 4.5981,
        longitude: -74.076,
        name: 'Plaza de Bolívar'
      }
    },
    fields: [
      { key: 'latitude', kind: 'number', label: 'Latitude' },
      { key: 'longitude', kind: 'number', label: 'Longitude' },
      { key: 'name', kind: 'text', label: 'Name', optional: true },
      { key: 'address', kind: 'text', label: 'Address', optional: true }
    ],
    summary: 'A point on the map.',
    title: 'Location'
  }),
  message('sendContacts', {
    docs: 'messages/contacts-messages',
    examples: {
      Person: {
        contacts: [
          {
            emails: [{ email: 'ana@example.com', type: 'Work' }],
            name: { first_name: 'Ana', formatted_name: 'Ana Pérez' },
            org: { company: 'Example Coffee' },
            phones: [{ phone: '+573001234567', type: 'Mobile' }]
          }
        ]
      }
    },
    fields: [
      {
        fields: [
          { key: 'name.formatted_name', kind: 'text', label: 'Full name' },
          { key: 'name.first_name', kind: 'text', label: 'First name', optional: true },
          { key: 'org.company', kind: 'text', label: 'Company', optional: true },
          {
            fields: [
              { key: 'phone', kind: 'text', label: 'Phone' },
              { key: 'type', kind: 'text', label: 'Type', optional: true }
            ],
            itemLabel: 'phone',
            key: 'phones',
            kind: 'list',
            label: 'Phones',
            optional: true
          },
          {
            fields: [
              { key: 'email', kind: 'text', label: 'Email' },
              { key: 'type', kind: 'text', label: 'Type', optional: true }
            ],
            itemLabel: 'email',
            key: 'emails',
            kind: 'list',
            label: 'Emails',
            optional: true
          }
        ],
        itemLabel: 'contact',
        key: 'contacts',
        kind: 'list',
        label: 'Contacts'
      }
    ],
    summary: 'Contact cards that the user can save.',
    title: 'Contacts'
  })
]

const interactiveMessages = [
  message('sendButtons', {
    docs: 'messages/interactive-reply-buttons-messages',
    examples: {
      Confirm: {
        buttons: [
          { id: 'confirm', title: 'Confirm' },
          { id: 'reschedule', title: 'Reschedule' },
          { id: 'cancel', title: 'Cancel' }
        ],
        footer: 'Example Clinic',
        text: 'You have an appointment tomorrow at 10:00. Do you confirm it?'
      },
      'With an image': {
        buttons: [
          { id: 'yes', title: 'Order again' },
          { id: 'no', title: 'Not today' }
        ],
        header: { image: { link: IMAGE }, type: 'image' },
        text: 'Your usual cappuccino?'
      }
    },
    fields: [header, body, footer, replyButtons],
    summary: 'Up to three quick replies. Tap one on the phone to see its webhook.',
    title: 'Reply buttons'
  }),
  message('sendList', {
    docs: 'messages/interactive-list-messages',
    examples: {
      Menu: {
        buttonText: 'See options',
        sections: [
          {
            rows: [
              { description: 'Where it is and when it arrives', id: 'order', title: 'My order' },
              { id: 'return', title: 'Returns' }
            ],
            title: 'Support'
          },
          { rows: [{ id: 'agent', title: 'Talk to someone' }], title: 'Sales' }
        ],
        text: 'How can we help you?'
      }
    },
    fields: [
      { key: 'header', kind: 'text', label: 'Header', max: 60, optional: true },
      { ...body, max: 4096 },
      footer,
      buttonText,
      {
        fields: [
          { key: 'title', kind: 'text', label: 'Title', max: 24 },
          {
            fields: [
              { key: 'title', kind: 'text', label: 'Title', max: 24 },
              { key: 'description', kind: 'text', label: 'Description', max: 72, optional: true },
              { key: 'id', kind: 'text', label: 'ID', max: 200, mono: true }
            ],
            itemLabel: 'row',
            key: 'rows',
            kind: 'list',
            label: 'Rows',
            maxItems: 10
          }
        ],
        hint: 'Up to 10 rows in total.',
        itemLabel: 'section',
        key: 'sections',
        kind: 'list',
        label: 'Sections',
        maxItems: 10
      }
    ],
    summary: 'A menu with up to 10 options in sections.',
    title: 'List'
  }),
  message('sendCtaUrl', {
    docs: 'messages/interactive-cta-url-messages',
    examples: {
      Tracking: {
        buttonText: 'Track it',
        text: 'Your order is on its way.',
        url: 'https://example.com/orders/1234'
      }
    },
    fields: [
      header,
      body,
      footer,
      buttonText,
      { key: 'url', kind: 'text', label: 'URL', mono: true }
    ],
    summary: 'A button that opens a page, without showing the URL in the text.',
    title: 'URL button'
  }),
  message('sendCarousel', {
    docs: 'messages/interactive-media-carousel-messages',
    examples: {
      'With links': {
        cards: [
          {
            buttonText: 'See more',
            media: { link: IMAGE, type: 'image' },
            text: 'Coffee of the month',
            url: 'https://example.com/coffee'
          },
          {
            buttonText: 'See more',
            media: { link: IMAGE_2, type: 'image' },
            text: 'Fresh bread every day',
            url: 'https://example.com/bakery'
          }
        ],
        text: 'New this week'
      },
      'With quick replies': {
        cards: [
          {
            buttons: [{ id: 'coffee', title: 'I want it' }],
            media: { link: IMAGE, type: 'image' },
            text: 'Coffee of the month'
          },
          {
            buttons: [{ id: 'bread', title: 'I want it' }],
            media: { link: IMAGE_2, type: 'image' },
            text: 'Fresh bread every day'
          }
        ],
        text: 'What do you want today?'
      }
    },
    fields: [
      body,
      {
        fields: [
          { key: 'media.type', kind: 'select', label: 'Type', options: ['image', 'video'] },
          { key: 'media.link', kind: 'text', label: 'Link', mono: true },
          { key: 'text', kind: 'text', label: 'Text', max: 160, multiline: true, optional: true },
          { ...buttonText, when: 'url' },
          { key: 'url', kind: 'text', label: 'URL', mono: true, when: 'url' },
          { ...replyButtons, maxItems: 2, when: 'buttons' }
        ],
        hint: 'Between 2 and 10. All of them use the same kind of button.',
        itemLabel: 'card',
        key: 'cards',
        kind: 'list',
        label: 'Cards',
        maxItems: 10
      }
    ],
    summary: 'Cards with an image or a video that the user slides.',
    title: 'Carousel'
  }),
  message('sendFlow', {
    docs: 'flows/guides/sendingaflow',
    examples: {
      'Open a screen': {
        buttonText: 'Book',
        flowId: FLOW_ID,
        flowToken: 'session-1',
        screen: 'WELCOME',
        text: 'Choose the day and the time of your appointment.'
      },
      'Ask the endpoint': {
        action: 'data_exchange',
        buttonText: 'Book',
        flowId: FLOW_ID,
        flowToken: 'session-1',
        text: 'Choose the day and the time of your appointment.'
      }
    },
    fields: [
      header,
      body,
      footer,
      { ...buttonText, max: 30 },
      { key: 'flowId', kind: 'text', label: 'Flow ID', lookup: 'flows', mono: true },
      {
        hint: 'Your identifier of the session. It comes back with the answers.',
        key: 'flowToken',
        kind: 'text',
        label: 'Flow token',
        mono: true,
        optional: true
      },
      {
        hint: 'With "data_exchange", your endpoint chooses the first screen.',
        key: 'action',
        kind: 'select',
        label: 'Action',
        optional: true,
        options: ['navigate', 'data_exchange']
      },
      { key: 'screen', kind: 'text', label: 'First screen', mono: true, optional: true },
      { key: 'data', kind: 'json', label: 'Data of the screen', optional: true, rows: 3 },
      {
        hint: 'Use "draft" for a Flow that is not published.',
        key: 'mode',
        kind: 'select',
        label: 'Mode',
        optional: true,
        options: ['published', 'draft']
      }
    ],
    summary: 'A button that opens a form inside WhatsApp.',
    title: 'Flow'
  }),
  message('requestLocation', {
    docs: 'messages/location-request-messages',
    examples: { Delivery: { text: 'Where do we deliver your order?' } },
    fields: [body],
    summary: 'Asks the user to share their location.',
    title: 'Ask for a location'
  }),
  message('requestContactInfo', {
    docs: 'business-scoped-user-ids#requesting-phone-numbers-from-users',
    examples: { 'Phone number': { text: 'Share your phone number so we can call you.' } },
    fields: [body],
    summary: 'Asks for the phone number of a user when you only have their ID.',
    title: 'Ask for a phone number'
  }),
  message('requestAddress', {
    docs: 'messages/address-messages',
    examples: {
      Delivery: { country: 'IN', text: 'Where do we deliver it?', values: { name: 'Asha' } }
    },
    fields: [
      header,
      body,
      footer,
      { key: 'country', kind: 'text', label: 'Country', mono: true },
      {
        hint: 'What the form already has.',
        key: 'values',
        kind: 'json',
        label: 'Values',
        optional: true,
        rows: 3
      }
    ],
    note: 'Only for businesses in India and their users in India.',
    summary: 'Opens a form with the delivery address.',
    title: 'Ask for an address'
  })
]

const productMessages = [
  message('sendProduct', {
    docs: 'catalogs/single-product-messages',
    examples: {
      Product: { catalogId: CATALOG_ID, productRetailerId: 'SKU-1', text: 'Back in stock' }
    },
    fields: [
      { ...body, optional: true },
      footer,
      catalogId,
      { key: 'productRetailerId', kind: 'text', label: 'Product ID', mono: true }
    ],
    note: catalogNote,
    summary: 'One product of your catalog.',
    title: 'Product'
  }),
  message('sendProductList', {
    docs: 'catalogs/multi-product-messages',
    examples: {
      Menu: {
        catalogId: CATALOG_ID,
        header: 'Our menu',
        sections: [
          { productRetailerIds: ['SKU-1', 'SKU-2'], title: 'Coffee' },
          { productRetailerIds: ['SKU-3'], title: 'Bakery' }
        ],
        text: 'Choose what you like.'
      }
    },
    fields: [
      { key: 'header', kind: 'text', label: 'Header', max: 60 },
      body,
      footer,
      catalogId,
      {
        fields: [
          { key: 'title', kind: 'text', label: 'Title', max: 24 },
          { itemLabel: 'product', key: 'productRetailerIds', kind: 'texts', label: 'Product IDs' }
        ],
        hint: 'Up to 30 products in total.',
        itemLabel: 'section',
        key: 'sections',
        kind: 'list',
        label: 'Sections',
        maxItems: 10
      }
    ],
    note: catalogNote,
    summary: 'Up to 30 products in sections.',
    title: 'Product list'
  }),
  message('sendProductCarousel', {
    docs: 'catalogs/interactive-product-carousel-messages',
    examples: {
      News: {
        catalogId: CATALOG_ID,
        productRetailerIds: ['SKU-1', 'SKU-2', 'SKU-3'],
        text: 'New this week'
      }
    },
    fields: [
      body,
      catalogId,
      {
        hint: 'Between 2 and 10.',
        itemLabel: 'product',
        key: 'productRetailerIds',
        kind: 'texts',
        label: 'Product IDs',
        maxItems: 10
      }
    ],
    note: catalogNote,
    summary: 'Products that the user slides.',
    title: 'Product carousel'
  }),
  message('sendCatalog', {
    docs: 'catalogs/catalog-messages',
    examples: { Catalog: { text: 'See all our products and order from here.' } },
    fields: [
      body,
      footer,
      {
        hint: 'The product whose image is shown.',
        key: 'thumbnailProductRetailerId',
        kind: 'text',
        label: 'Product ID of the image',
        mono: true,
        optional: true
      }
    ],
    note: catalogNote,
    summary: 'A button that opens your whole catalog.',
    title: 'Catalog'
  })
]

const templateMessages = [
  message('sendTemplate', {
    docs: 'templates/overview',
    examples: {
      'Text and link': {
        components: [
          {
            parameters: [
              { text: 'Ana', type: 'text' },
              { text: 'A-1234', type: 'text' }
            ],
            type: 'body'
          },
          {
            index: 0,
            parameters: [{ text: 'A-1234', type: 'text' }],
            sub_type: 'url',
            type: 'button'
          }
        ],
        language: 'en_US',
        name: 'order_shipped'
      },
      'Image and quick replies': {
        components: [
          { parameters: [{ image: { link: IMAGE }, type: 'image' }], type: 'header' },
          { parameters: [{ parameter_name: 'name', text: 'Ana', type: 'text' }], type: 'body' },
          {
            index: 0,
            parameters: [{ payload: 'offer:accept', type: 'payload' }],
            sub_type: 'quick_reply',
            type: 'button'
          }
        ],
        language: 'en_US',
        name: 'monthly_offer'
      },
      'Without variables': { language: 'en_US', name: 'hello_world' }
    },
    fields: [
      {
        hint: 'Choose one from the account to get its variables.',
        key: 'name',
        kind: 'text',
        label: 'Template',
        lookup: 'templates',
        mono: true
      },
      { key: 'language', kind: 'text', label: 'Language', mono: true },
      {
        hint: 'The values of the variables.',
        key: 'components',
        kind: 'json',
        label: 'Components',
        optional: true,
        rows: 12
      }
    ],
    summary: 'The only message that works outside the 24-hour window.',
    title: 'Template'
  }),
  message('sendAuthTemplate', {
    docs: 'templates/authentication-templates/copy-code-button-authentication-templates',
    examples: { Code: { code: '123456', language: 'en_US', name: 'login_code' } },
    fields: [
      { key: 'name', kind: 'text', label: 'Template', lookup: 'templates', mono: true },
      { key: 'language', kind: 'text', label: 'Language', mono: true },
      { key: 'code', kind: 'text', label: 'Code', max: 15, mono: true }
    ],
    note: 'Meta only accepts phone numbers here, not user IDs.',
    summary: 'A one-time code with a button to copy it.',
    target: 'phone',
    title: 'One-time code'
  })
]

const conversationActions = [
  withArguments('messages', 'markAsRead', {
    args: ({ messageId }) => [messageId],
    docs: 'messages/mark-message-as-read',
    examples: { Message: { messageId: RECEIVED_MESSAGE_ID } },
    fields: [receivedMessage],
    summary: 'Shows the blue check marks on a message and the ones before it.',
    title: 'Mark as read'
  }),
  withArguments('messages', 'sendTypingIndicator', {
    args: ({ messageId }) => [messageId],
    docs: 'typing-indicators',
    examples: { Message: { messageId: RECEIVED_MESSAGE_ID } },
    fields: [receivedMessage],
    note: 'It also marks the message as read.',
    summary: 'Shows that you are typing for up to 25 seconds, or until you reply.',
    title: 'Typing indicator'
  }),
  message('sendReaction', {
    docs: 'messages/reaction-messages',
    examples: { 'Thumbs up': { emoji: '👍', messageId: RECEIVED_MESSAGE_ID } },
    fields: [receivedMessage, { key: 'emoji', kind: 'text', label: 'Emoji' }],
    summary: 'Adds an emoji to a message of the user.',
    target: 'user',
    title: 'React'
  }),
  message('removeReaction', {
    docs: 'messages/reaction-messages',
    examples: { Message: { messageId: RECEIVED_MESSAGE_ID } },
    fields: [receivedMessage],
    summary: 'Removes your reaction from a message.',
    target: 'user',
    title: 'Remove a reaction'
  })
]

export {
  contentMessages,
  conversationActions,
  interactiveMessages,
  productMessages,
  templateMessages
}
