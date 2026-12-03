import { describe, expect, it } from 'vite-plus/test'

import type { WhatsAppClient } from '@/client'
import type { AsyncResult } from '@/core/http'
import type { SentMessage } from '@/types/messages'

import { BASE_URL, getRequest, json, makeClient, mockFetch, SENT } from '../helpers'

const to = '15550001111'
const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to }

type Send = (messages: WhatsAppClient['messages']) => AsyncResult<SentMessage>

const cases: [name: string, send: Send, payload: object][] = [
  [
    'text',
    async (messages) => messages.sendText({ previewUrl: true, text: 'Hi', to }),
    { text: { body: 'Hi', preview_url: true }, type: 'text' }
  ],
  [
    'image',
    async (messages) => messages.sendImage({ caption: 'C', media: { id: 'M' }, to }),
    { image: { caption: 'C', id: 'M' }, type: 'image' }
  ],
  [
    'video',
    async (messages) => messages.sendVideo({ media: { link: 'https://example.com/v' }, to }),
    { type: 'video', video: { link: 'https://example.com/v' } }
  ],
  [
    'audio',
    async (messages) => messages.sendAudio({ media: { id: 'M' }, to, voice: true }),
    { audio: { id: 'M', voice: true }, type: 'audio' }
  ],
  [
    'document',
    async (messages) =>
      messages.sendDocument({ caption: 'C', filename: 'a.pdf', media: { id: 'M' }, to }),
    { document: { caption: 'C', filename: 'a.pdf', id: 'M' }, type: 'document' }
  ],
  [
    'sticker',
    async (messages) => messages.sendSticker({ media: { id: 'M' }, to }),
    { sticker: { id: 'M' }, type: 'sticker' }
  ],
  [
    'location',
    async (messages) =>
      messages.sendLocation({ address: 'A', latitude: 4.5, longitude: -74, name: 'N', to }),
    { location: { address: 'A', latitude: '4.5', longitude: '-74', name: 'N' }, type: 'location' }
  ],
  [
    'reaction',
    async (messages) => messages.sendReaction({ emoji: '👍', messageId: 'wamid.0', to }),
    { reaction: { emoji: '👍', message_id: 'wamid.0' }, type: 'reaction' }
  ],
  [
    'reaction removal',
    async (messages) => messages.removeReaction({ messageId: 'wamid.0', to }),
    { reaction: { emoji: '', message_id: 'wamid.0' }, type: 'reaction' }
  ],
  [
    'contacts',
    async (messages) =>
      messages.sendContacts({ contacts: [{ name: { formatted_name: 'N' } }], to }),
    { contacts: [{ name: { formatted_name: 'N' } }], type: 'contacts' }
  ],
  [
    'buttons',
    async (messages) =>
      messages.sendButtons({
        buttons: [{ id: '1', title: 'One' }],
        footer: 'F',
        header: { text: 'H', type: 'text' },
        text: 'Hi',
        to
      }),
    {
      interactive: {
        action: { buttons: [{ reply: { id: '1', title: 'One' }, type: 'reply' }] },
        body: { text: 'Hi' },
        footer: { text: 'F' },
        header: { text: 'H', type: 'text' },
        type: 'button'
      },
      type: 'interactive'
    }
  ],
  [
    'list',
    async (messages) =>
      messages.sendList({
        buttonText: 'Open',
        header: 'H',
        sections: [{ rows: [{ id: 'row-id', title: 'Row' }], title: 'S' }],
        text: 'Hi',
        to
      }),
    {
      interactive: {
        action: {
          button: 'Open',
          sections: [{ rows: [{ id: 'row-id', title: 'Row' }], title: 'S' }]
        },
        body: { text: 'Hi' },
        header: { text: 'H', type: 'text' },
        type: 'list'
      },
      type: 'interactive'
    }
  ],
  [
    'CTA URL',
    async (messages) =>
      messages.sendCtaUrl({ buttonText: 'Open', text: 'Hi', to, url: 'https://example.com' }),
    {
      interactive: {
        action: {
          name: 'cta_url',
          parameters: { display_text: 'Open', url: 'https://example.com' }
        },
        body: { text: 'Hi' },
        type: 'cta_url'
      },
      type: 'interactive'
    }
  ],
  [
    'flow',
    async (messages) =>
      messages.sendFlow({
        action: 'navigate',
        buttonText: 'Start',
        data: { a: 1 },
        flowId: 'FLOW',
        flowToken: 'T',
        mode: 'draft',
        screen: 'FIRST',
        text: 'Hi',
        to
      }),
    {
      interactive: {
        action: {
          name: 'flow',
          parameters: {
            flow_action: 'navigate',
            flow_action_payload: { data: { a: 1 }, screen: 'FIRST' },
            flow_cta: 'Start',
            flow_id: 'FLOW',
            flow_message_version: '3',
            flow_token: 'T',
            mode: 'draft'
          }
        },
        body: { text: 'Hi' },
        type: 'flow'
      },
      type: 'interactive'
    }
  ],
  [
    'carousel with URLs',
    async (messages) =>
      messages.sendCarousel({
        cards: [
          {
            buttonText: 'Buy',
            media: { link: 'https://example.com/i', type: 'image' },
            text: 'One',
            url: 'https://example.com/1'
          },
          {
            buttonText: 'Buy',
            media: { link: 'https://example.com/v', type: 'video' },
            url: 'https://example.com/2'
          }
        ],
        text: 'Hi',
        to
      }),
    {
      interactive: {
        action: {
          cards: [
            {
              action: {
                name: 'cta_url',
                parameters: { display_text: 'Buy', url: 'https://example.com/1' }
              },
              body: { text: 'One' },
              card_index: 0,
              header: { image: { link: 'https://example.com/i' }, type: 'image' },
              type: 'cta_url'
            },
            {
              action: {
                name: 'cta_url',
                parameters: { display_text: 'Buy', url: 'https://example.com/2' }
              },
              card_index: 1,
              header: { type: 'video', video: { link: 'https://example.com/v' } },
              type: 'cta_url'
            }
          ]
        },
        body: { text: 'Hi' },
        type: 'carousel'
      },
      type: 'interactive'
    }
  ],
  [
    'carousel with quick replies',
    async (messages) =>
      messages.sendCarousel({
        cards: [
          {
            buttons: [{ id: '1', title: 'One' }],
            media: { link: 'https://example.com/i', type: 'image' }
          }
        ],
        text: 'Hi',
        to
      }),
    {
      interactive: {
        action: {
          cards: [
            {
              action: {
                buttons: [{ quick_reply: { id: '1', title: 'One' }, type: 'quick_reply' }]
              },
              card_index: 0,
              header: { image: { link: 'https://example.com/i' }, type: 'image' },
              type: 'cta_url'
            }
          ]
        },
        body: { text: 'Hi' },
        type: 'carousel'
      },
      type: 'interactive'
    }
  ],
  [
    'product carousel',
    async (messages) =>
      messages.sendProductCarousel({
        catalogId: 'C',
        productRetailerIds: ['A', 'B'],
        text: 'Hi',
        to
      }),
    {
      interactive: {
        action: {
          cards: [
            {
              action: { catalog_id: 'C', product_retailer_id: 'A' },
              card_index: 0,
              type: 'product'
            },
            {
              action: { catalog_id: 'C', product_retailer_id: 'B' },
              card_index: 1,
              type: 'product'
            }
          ]
        },
        body: { text: 'Hi' },
        type: 'carousel'
      },
      type: 'interactive'
    }
  ],
  [
    'product',
    async (messages) => messages.sendProduct({ catalogId: 'C', productRetailerId: 'A', to }),
    {
      interactive: { action: { catalog_id: 'C', product_retailer_id: 'A' }, type: 'product' },
      type: 'interactive'
    }
  ],
  [
    'product list',
    async (messages) =>
      messages.sendProductList({
        catalogId: 'C',
        footer: 'F',
        header: 'H',
        sections: [{ productRetailerIds: ['A', 'B'], title: 'S' }],
        text: 'Hi',
        to
      }),
    {
      interactive: {
        action: {
          catalog_id: 'C',
          sections: [
            {
              product_items: [{ product_retailer_id: 'A' }, { product_retailer_id: 'B' }],
              title: 'S'
            }
          ]
        },
        body: { text: 'Hi' },
        footer: { text: 'F' },
        header: { text: 'H', type: 'text' },
        type: 'product_list'
      },
      type: 'interactive'
    }
  ],
  [
    'catalog',
    async (messages) => messages.sendCatalog({ text: 'Hi', to }),
    {
      interactive: {
        action: { name: 'catalog_message' },
        body: { text: 'Hi' },
        type: 'catalog_message'
      },
      type: 'interactive'
    }
  ],
  [
    'catalog with a thumbnail',
    async (messages) => messages.sendCatalog({ text: 'Hi', thumbnailProductRetailerId: 'A', to }),
    {
      interactive: {
        action: { name: 'catalog_message', parameters: { thumbnail_product_retailer_id: 'A' } },
        body: { text: 'Hi' },
        type: 'catalog_message'
      },
      type: 'interactive'
    }
  ],
  [
    'location request',
    async (messages) => messages.requestLocation({ text: 'Hi', to }),
    {
      interactive: {
        action: { name: 'send_location' },
        body: { text: 'Hi' },
        type: 'location_request_message'
      },
      type: 'interactive'
    }
  ],
  [
    'contact information request',
    async (messages) => messages.requestContactInfo({ text: 'Hi', to }),
    {
      interactive: {
        action: { name: 'request_contact_info' },
        body: { text: 'Hi' },
        type: 'request_contact_info'
      },
      type: 'interactive'
    }
  ],
  [
    'address request',
    async (messages) =>
      messages.requestAddress({
        country: 'IN',
        savedAddresses: [{ id: '1', value: { city: 'Mumbai' } }],
        text: 'Hi',
        to,
        validationErrors: { in_pin_code: 'Not found' },
        values: { in_pin_code: '666666' }
      }),
    {
      interactive: {
        action: {
          name: 'address_message',
          parameters: {
            country: 'IN',
            saved_addresses: [{ id: '1', value: { city: 'Mumbai' } }],
            validation_errors: { in_pin_code: 'Not found' },
            values: { in_pin_code: '666666' }
          }
        },
        body: { text: 'Hi' },
        type: 'address_message'
      },
      type: 'interactive'
    }
  ],
  [
    'template',
    async (messages) =>
      messages.sendTemplate({
        components: [
          { parameters: [{ parameter_name: 'n', text: 'A', type: 'text' }], type: 'body' }
        ],
        language: 'es',
        name: 'welcome',
        to
      }),
    {
      template: {
        components: [
          { parameters: [{ parameter_name: 'n', text: 'A', type: 'text' }], type: 'body' }
        ],
        language: { code: 'es' },
        name: 'welcome'
      },
      type: 'template'
    }
  ],
  [
    'authentication template',
    async (messages) =>
      messages.sendAuthTemplate({ code: '123456', language: 'es', name: 'otp', to }),
    {
      template: {
        components: [
          { parameters: [{ text: '123456', type: 'text' }], type: 'body' },
          {
            index: '0',
            parameters: [{ text: '123456', type: 'text' }],
            sub_type: 'url',
            type: 'button'
          }
        ],
        language: { code: 'es' },
        name: 'otp'
      },
      type: 'template'
    }
  ]
]

describe('messages', () => {
  it.each(cases)('sends %s', async (_name, send, payload) => {
    const fetch = mockFetch(json(SENT))
    const result = await send(makeClient(fetch).messages)

    const request = getRequest(fetch)
    expect(request.method).toBe('POST')
    expect(request.url).toBe(`${BASE_URL}/PHONE_ID/messages`)
    expect(request.headers.get('authorization')).toBe('Bearer TOKEN')
    expect(request.headers.get('content-type')).toBe('application/json')
    expect(request.body).toEqual({ ...base, ...payload })
    expect(result._unsafeUnwrap()).toEqual({ messageId: 'wamid.ID', waId: 'WA_ID' })
  })

  it('sends to a BSUID, as a reply', async () => {
    const fetch = mockFetch(
      json({ contacts: [{ input: 'US.1', user_id: 'US.1' }], messages: [{ id: 'wamid.ID' }] })
    )
    const result = await makeClient(fetch).messages.sendText({
      recipient: 'US.1',
      replyTo: 'wamid.PREVIOUS',
      text: 'Hi'
    })

    expect(getRequest(fetch).body).toEqual({
      context: { message_id: 'wamid.PREVIOUS' },
      messaging_product: 'whatsapp',
      recipient: 'US.1',
      recipient_type: 'individual',
      text: { body: 'Hi' },
      type: 'text'
    })
    expect(result._unsafeUnwrap()).toEqual({ messageId: 'wamid.ID', userId: 'US.1' })
  })

  it.each([
    ['image/png', { image: { caption: 'C', id: 'M' }, type: 'image' }],
    ['video/mp4', { type: 'video', video: { caption: 'C', id: 'M' } }],
    ['audio/ogg', { audio: { id: 'M' }, type: 'audio' }],
    ['application/pdf', { document: { caption: 'C', filename: 'a.x', id: 'M' }, type: 'document' }]
  ])('uploads and sends a %s file', async (type, payload) => {
    const fetch = mockFetch(json({ id: 'M' }), json(SENT))
    const file = new File(['content'], 'a.x', { type })
    const result = await makeClient(fetch).messages.sendFile({ caption: 'C', file, to })

    expect(result.isOk()).toBe(true)
    expect(getRequest(fetch, 0).url).toBe(`${BASE_URL}/PHONE_ID/media`)
    expect(getRequest(fetch, 1).body).toEqual({ ...base, ...payload })
  })

  it('marks a message as read, with and without typing', async () => {
    const fetch = mockFetch(json({ success: true }), json({ success: true }))
    const { messages } = makeClient(fetch)
    await messages.markAsRead('wamid.ID')
    await messages.sendTypingIndicator('wamid.ID')

    const read = { message_id: 'wamid.ID', messaging_product: 'whatsapp', status: 'read' }
    expect(getRequest(fetch, 0).body).toEqual(read)
    expect(getRequest(fetch, 1).body).toEqual({ ...read, typing_indicator: { type: 'text' } })
  })
})
