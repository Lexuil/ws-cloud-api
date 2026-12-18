import { BUSINESS_ACCOUNT_ID, PHONE_NUMBER_ID, USER_ID, USER_PHONE } from '@/operations/samples'

import type { Data } from './data'

const metadata = { display_phone_number: '15550783881', phone_number_id: PHONE_NUMBER_ID }
const contact = { profile: { name: 'Ana' }, user_id: USER_ID, wa_id: USER_PHONE }

function createMessageId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18))
  return `wamid.${btoa(String.fromCodePoint(...bytes))}`
}

function now(): number {
  return Math.floor(Date.now() / 1000)
}

function wrap(...changes: { field: string; value: Data }[]): Data {
  return {
    entry: [{ changes, id: BUSINESS_ACCOUNT_ID, time: now() }],
    object: 'whatsapp_business_account'
  }
}

/** The webhook of a message that the user sends. `content` has Meta's format. */
function createMessageWebhook(
  messageId: string,
  content: Data,
  options: { contextId?: string; hidePhone?: boolean } = {}
): Data {
  const { user_id: userId, wa_id: phone } = contact
  const message = {
    ...(options.contextId === undefined
      ? {}
      : { context: { from: metadata.display_phone_number, id: options.contextId } }),
    ...(options.hidePhone === true ? {} : { from: phone }),
    from_user_id: userId,
    id: messageId,
    timestamp: String(now()),
    ...content
  }
  const { wa_id: _phone, ...contactWithoutPhone } = contact
  return wrap({
    field: 'messages',
    value: {
      contacts: [options.hidePhone === true ? contactWithoutPhone : contact],
      messages: [message],
      messaging_product: 'whatsapp',
      metadata
    }
  })
}

function createStatusWebhook(
  messageId: string,
  status: string,
  errors?: Data[],
  callbackData?: string
): Data {
  return wrap({
    field: 'messages',
    value: {
      contacts: [contact],
      messaging_product: 'whatsapp',
      metadata,
      statuses: [
        {
          ...(errors === undefined ? {} : { errors }),
          ...(callbackData === undefined ? {} : { biz_opaque_callback_data: callbackData }),
          id: messageId,
          recipient_id: USER_PHONE,
          recipient_user_id: USER_ID,
          status,
          timestamp: String(now())
        }
      ]
    }
  })
}

function createAccountWebhook(field: string, value: Data): Data {
  return wrap({ field, value })
}

/** The contents that the user sends when they interact with a message. */
const replies = {
  address: (values: Data): Data => ({
    interactive: {
      nfm_reply: {
        body: 'Sent',
        name: 'address_message',
        response_json: JSON.stringify({ values })
      },
      type: 'nfm_reply'
    },
    type: 'interactive'
  }),
  button: (id: string, title: string): Data => ({
    interactive: { button_reply: { id, title }, type: 'button_reply' },
    type: 'interactive'
  }),
  contactInfo: (): Data => ({
    contacts: [
      {
        name: { first_name: 'Ana', formatted_name: 'Ana' },
        origin: 'contact_request',
        phones: [{ phone: `+${USER_PHONE}`, type: 'CELL', wa_id: USER_PHONE }]
      }
    ],
    type: 'contacts'
  }),
  flow: (answers: Data): Data => ({
    interactive: {
      nfm_reply: { body: 'Sent', name: 'flow', response_json: JSON.stringify(answers) },
      type: 'nfm_reply'
    },
    type: 'interactive'
  }),
  list: (id: string, title: string, description?: string): Data => ({
    interactive: {
      list_reply: { ...(description === undefined ? {} : { description }), id, title },
      type: 'list_reply'
    },
    type: 'interactive'
  }),
  location: (): Data => ({
    location: { address: 'Bogotá, Colombia', latitude: 4.5981, longitude: -74.076, name: 'Home' },
    type: 'location'
  }),
  order: (catalogId: string, productIds: string[]): Data => ({
    order: {
      catalog_id: catalogId,
      product_items: productIds.map((id) => ({
        currency: 'USD',
        item_price: 4.5,
        product_retailer_id: id,
        quantity: 1
      })),
      text: ''
    },
    type: 'order'
  }),
  reaction: (messageId: string, emoji?: string): Data => ({
    reaction: { ...(emoji === undefined ? {} : { emoji }), message_id: messageId },
    type: 'reaction'
  }),
  templateButton: (payload: string, text: string): Data => ({
    button: { payload, text },
    type: 'button'
  }),
  text: (body: string): Data => ({ text: { body }, type: 'text' })
}

const SENT_ID = 'wamid.HBgLMTU1NTA3ODM4ODEVAgARGBI5QTNDQTVCM0Q0Q0Q2RTY3RTcA'
const RECEIVED_ID = 'wamid.HBgLNTczMDAxMjM0NTY3FQIAEhgUM0E0QTY1OTlBRUUwMzgxMDE0NEYA'
const file = { mime_type: 'image/jpeg', sha256: 'SHA256', url: 'https://lookaside.fbsbx.com/FILE' }
const template = {
  message_template_id: 1_627_019_861_106_475,
  message_template_language: 'en_US',
  message_template_name: 'order_shipped'
}

const samples: { name: string; payload: () => Data }[] = [
  {
    name: 'Text',
    payload: () => createMessageWebhook(RECEIVED_ID, replies.text('Hi, are you open today?'))
  },
  {
    name: 'Text without a phone number',
    payload: () =>
      createMessageWebhook(RECEIVED_ID, replies.text('Hi! I use a username.'), { hidePhone: true })
  },
  {
    name: 'Image',
    payload: () =>
      createMessageWebhook(RECEIVED_ID, {
        image: { caption: 'It arrived like this', id: '1037543291543636', ...file },
        type: 'image'
      })
  },
  {
    name: 'Reply button',
    payload: () =>
      createMessageWebhook(RECEIVED_ID, replies.button('confirm', 'Confirm'), {
        contextId: SENT_ID
      })
  },
  {
    name: 'List option',
    payload: () =>
      createMessageWebhook(RECEIVED_ID, replies.list('order', 'My order'), { contextId: SENT_ID })
  },
  {
    name: 'Answers of a Flow',
    payload: () =>
      createMessageWebhook(
        RECEIVED_ID,
        replies.flow({ date: '2026-12-24', flow_token: 'session-1' }),
        { contextId: SENT_ID }
      )
  },
  {
    name: 'Order',
    payload: () =>
      createMessageWebhook(RECEIVED_ID, replies.order('194836987003835', ['SKU-1', 'SKU-2']))
  },
  {
    name: 'Reaction',
    payload: () => createMessageWebhook(RECEIVED_ID, replies.reaction(SENT_ID, '❤️'))
  },
  { name: 'Status: delivered', payload: () => createStatusWebhook(SENT_ID, 'delivered') },
  {
    name: 'Status: failed',
    payload: () =>
      createStatusWebhook(SENT_ID, 'failed', [
        {
          code: 131_047,
          error_data: {
            details: 'More than 24 hours have passed since the recipient last replied.'
          },
          message: 'Re-engagement message',
          title: 'Re-engagement message'
        }
      ])
  },
  {
    name: 'Several events in one request',
    payload: () => ({
      entry: [
        createMessageWebhook(RECEIVED_ID, replies.text('First')),
        createMessageWebhook(`${RECEIVED_ID}2`, replies.text('Second')),
        createStatusWebhook(SENT_ID, 'read')
      ].flatMap((payload) => payload['entry']),
      object: 'whatsapp_business_account'
    })
  },
  {
    name: 'Template rejected',
    payload: () =>
      createAccountWebhook('message_template_status_update', {
        ...template,
        event: 'REJECTED',
        message_template_category: 'MARKETING',
        reason: 'INVALID_FORMAT',
        rejection_info: {
          reason: 'The variables are next to each other.',
          recommendation: 'Add text between the variables.'
        }
      })
  },
  {
    name: 'Template quality',
    payload: () =>
      createAccountWebhook('message_template_quality_update', {
        ...template,
        new_quality_score: 'YELLOW',
        previous_quality_score: 'GREEN'
      })
  },
  {
    name: 'Account restricted',
    payload: () =>
      createAccountWebhook('account_update', {
        event: 'ACCOUNT_RESTRICTION',
        restriction_info: [
          {
            expiration: now() + 86_400,
            remediation: 'Wait until the restriction expires.',
            restriction_type: 'RESTRICTED_BIZ_INITIATED_MESSAGING'
          }
        ]
      })
  },
  {
    name: 'Something new',
    payload: () => createAccountWebhook('field_of_the_future', { event: 'NEW' })
  }
]

export {
  createAccountWebhook,
  createMessageId,
  createMessageWebhook,
  createStatusWebhook,
  replies,
  samples
}
