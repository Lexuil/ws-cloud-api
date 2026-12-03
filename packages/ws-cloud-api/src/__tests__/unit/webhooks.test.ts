import { createHmac } from 'node:crypto'
import { describe, expect, it } from 'vite-plus/test'
import { z } from 'zod'

import type { MessageContent, MessageEvent, WebhookEvent } from '@/webhooks'

import { parseFlowReply, parseWebhook, verifyChallenge, verifySignature } from '@/webhooks'

const metadata = { display_phone_number: '15550000000', phone_number_id: 'PHONE_ID' }
const contact = { profile: { name: 'NAME', username: 'USER' }, user_id: 'US.1', wa_id: '1555' }
const message = { from: '1555', from_user_id: 'US.1', id: 'wamid.1', timestamp: '1700000000' }

function change(value: object, field = 'messages'): object {
  return { field, value }
}

function payload(...changes: object[]): { entry: object[]; object: string } {
  return { entry: [{ changes, id: 'WABA_ID' }], object: 'whatsapp_business_account' }
}

function parseOne(body: unknown): WebhookEvent {
  const events = parseWebhook(body)
  expect(events).toHaveLength(1)
  return events[0]
}

function parseMessage(fields: object, contacts: object[] = [contact]): MessageEvent {
  const event = parseOne(
    payload(change({ contacts, messages: [{ ...message, ...fields }], metadata }))
  )
  if (event.type !== 'message') {
    throw new Error(`Expected a message and got ${event.type}`)
  }
  return event
}

describe('parseWebhook', () => {
  it('returns the message with its sender and phone number', () => {
    expect(parseMessage({ text: { body: 'Hi' }, type: 'text' })).toMatchObject({
      businessAccountId: 'WABA_ID',
      content: { text: 'Hi', type: 'text' },
      displayPhoneNumber: '15550000000',
      from: { name: 'NAME', phone: '1555', userId: 'US.1', username: 'USER' },
      messageId: 'wamid.1',
      phoneNumberId: 'PHONE_ID',
      timestamp: new Date(1_700_000_000_000)
    })
  })

  const media = { id: 'M', mime_type: 'a/b', sha256: 'H' }
  const parsedMedia = { mediaId: 'M', mimeType: 'a/b', sha256: 'H' }
  const contents: [object, MessageContent][] = [
    [
      { image: { ...media, caption: 'C' }, type: 'image' },
      { ...parsedMedia, caption: 'C', type: 'image' }
    ],
    [
      { type: 'video', video: media },
      { ...parsedMedia, type: 'video' }
    ],
    [
      { audio: { ...media, voice: true }, type: 'audio' },
      { ...parsedMedia, type: 'audio', voice: true }
    ],
    [
      { document: { ...media, caption: 'C', filename: 'a.pdf' }, type: 'document' },
      { ...parsedMedia, caption: 'C', filename: 'a.pdf', type: 'document' }
    ],
    [
      { sticker: media, type: 'sticker' },
      { ...parsedMedia, animated: false, type: 'sticker' }
    ],
    [
      {
        interactive: { button_reply: { id: 'B', title: 'T' }, type: 'button_reply' },
        type: 'interactive'
      },
      { id: 'B', title: 'T', type: 'buttonReply' }
    ],
    [
      {
        interactive: { list_reply: { description: 'D', id: 'L', title: 'T' }, type: 'list_reply' },
        type: 'interactive'
      },
      { description: 'D', id: 'L', title: 'T', type: 'listReply' }
    ],
    [
      { button: { payload: 'P', text: 'T' }, type: 'button' },
      { payload: 'P', text: 'T', type: 'templateButton' }
    ],
    [
      { reaction: { emoji: '👍', message_id: 'wamid.0' }, type: 'reaction' },
      { emoji: '👍', messageId: 'wamid.0', type: 'reaction' }
    ],
    [
      { reaction: { message_id: 'wamid.0' }, type: 'reaction' },
      { messageId: 'wamid.0', type: 'reaction' }
    ],
    [
      {
        interactive: { nfm_reply: { response_json: '{"a":1}' }, type: 'nfm_reply' },
        type: 'interactive'
      },
      { data: { a: 1 }, responseJson: '{"a":1}', type: 'flowReply' }
    ],
    [
      {
        interactive: { nfm_reply: { response_json: '{broken' }, type: 'nfm_reply' },
        type: 'interactive'
      },
      { responseJson: '{broken', type: 'flowReply' }
    ],
    [
      { errors: [{ code: 131_051 }], type: 'unsupported', unsupported: { type: 'poll' } },
      {
        errors: [{ category: 'invalid_request', metaCode: 131_051, retryable: false }],
        type: 'unsupported',
        unsupportedType: 'poll'
      }
    ],
    [
      {
        location: { address: 'A', latitude: 4.5, longitude: 0, name: 'N', url: 'U' },
        type: 'location'
      },
      { address: 'A', latitude: 4.5, longitude: 0, name: 'N', type: 'location', url: 'U' }
    ],
    [
      { location: { latitude: 4.5 }, type: 'location' },
      { messageType: 'location', type: 'unknown' }
    ],
    [
      {
        contacts: [
          {
            addresses: [{ city: 'C', country_code: 'co' }],
            birthday: '2000-01-01',
            emails: [{ email: 'a@example.com', type: 'WORK' }],
            name: { first_name: 'A', formatted_name: 'A B', last_name: 'B' },
            org: { company: 'O' },
            origin: 'other',
            phones: [{ phone: '+1 555', type: 'MOBILE', wa_id: '1555' }],
            urls: [{ url: 'https://example.com' }],
            vcard: 'VCARD'
          }
        ],
        type: 'contacts'
      },
      {
        contacts: [
          {
            addresses: [{ city: 'C', countryCode: 'co' }],
            birthday: '2000-01-01',
            emails: [{ email: 'a@example.com', type: 'WORK' }],
            name: { first: 'A', formatted: 'A B', last: 'B' },
            organization: { company: 'O' },
            origin: 'other',
            phones: [{ phone: '+1 555', type: 'MOBILE', waId: '1555' }],
            urls: [{ url: 'https://example.com' }],
            vcard: 'VCARD'
          }
        ],
        type: 'contacts'
      }
    ],
    [
      {
        contacts: [{ origin: 'contact_request', phones: [{ phone: '1555', wa_id: '1555' }] }],
        type: 'contacts'
      },
      {
        contacts: [
          {
            addresses: [],
            emails: [],
            origin: 'contact_request',
            phones: [{ phone: '1555', waId: '1555' }],
            urls: []
          }
        ],
        type: 'contacts'
      }
    ],
    [
      {
        order: {
          catalog_id: 'C',
          product_items: [
            { currency: 'USD', item_price: 7.99, product_retailer_id: 'A', quantity: 2 }
          ],
          text: 'T'
        },
        type: 'order'
      },
      {
        catalogId: 'C',
        products: [{ currency: 'USD', price: 7.99, productRetailerId: 'A', quantity: 2 }],
        text: 'T',
        type: 'order'
      }
    ],
    [
      {
        interactive: {
          product: {
            currency_code: 'USD',
            price_amount: 1000,
            retailer_id: 'A',
            sale_price_amount: 800,
            title: 'T'
          },
          type: 'product'
        },
        type: 'interactive'
      },
      {
        currency: 'USD',
        price: 1,
        productRetailerId: 'A',
        salePrice: 0.8,
        title: 'T',
        type: 'product'
      }
    ],
    [
      {
        interactive: {
          nfm_reply: {
            name: 'address_message',
            response_json: '{"saved_address_id":"1","values":{"city":"Mumbai"}}'
          },
          type: 'nfm_reply'
        },
        type: 'interactive'
      },
      {
        responseJson: '{"saved_address_id":"1","values":{"city":"Mumbai"}}',
        savedAddressId: '1',
        type: 'addressReply',
        values: { city: 'Mumbai' }
      }
    ],
    [
      {
        edit: {
          message: { context: { id: 'M0' }, image: { ...media, caption: 'C' }, type: 'image' },
          original_message_id: 'wamid.0'
        },
        type: 'edit'
      },
      {
        content: { ...parsedMedia, caption: 'C', type: 'image' },
        messageId: 'wamid.0',
        type: 'edit'
      }
    ],
    [
      { edit: { message: { type: 'hologram' }, original_message_id: 'wamid.0' }, type: 'edit' },
      { content: { messageType: 'hologram', type: 'unknown' }, messageId: 'wamid.0', type: 'edit' }
    ],
    [
      { edit: { message: { type: 'edit' }, original_message_id: 'wamid.0' }, type: 'edit' },
      { messageType: 'edit', type: 'unknown' }
    ],
    [
      { revoke: { original_message_id: 'wamid.0' }, type: 'revoke' },
      { messageId: 'wamid.0', type: 'revoke' }
    ],
    ...['contacts', 'order', 'system', 'edit', 'revoke'].map((type): [object, MessageContent] => [
      { type },
      { messageType: type, type: 'unknown' }
    ]),
    [
      { hologram: {}, type: 'hologram' },
      { messageType: 'hologram', type: 'unknown' }
    ],
    [{ type: 'image' }, { messageType: 'image', type: 'unknown' }]
  ]

  it.each(contents)('parses %j', (fields, content) => {
    const event = parseMessage(fields)
    expect(event.content).toEqual(content)
    expect(event.raw).toMatchObject(fields)
  })

  it('works without a phone number', () => {
    const { from: _from, ...withoutPhone } = message
    const { wa_id: _waId, ...contactWithoutPhone } = contact
    const event = parseOne(
      payload(
        change({
          contacts: [contactWithoutPhone],
          messages: [{ ...withoutPhone, text: { body: 'Hi' }, type: 'text' }],
          metadata
        })
      )
    )
    expect(event).toMatchObject({ from: { name: 'NAME', userId: 'US.1' }, type: 'message' })
    expect(event).not.toHaveProperty('from.phone', expect.anything())
  })

  it('returns the new identifiers of a user, without a phone number or contacts', () => {
    const { from: _from, from_user_id: _userId, ...withoutUser } = message
    const system = { previous_user_id: 'US.1', type: 'user_changed_user_id', user_id: 'US.2' }
    const messages = [
      {
        ...message,
        system: { body: 'B', type: 'user_changed_number', wa_id: '1666' },
        type: 'system'
      },
      { ...withoutUser, system, type: 'system' }
    ]
    expect(parseWebhook(payload(change({ messages, metadata })))).toMatchObject([
      {
        content: { newPhone: '1666', systemType: 'user_changed_number', text: 'B', type: 'system' },
        from: { phone: '1555' }
      },
      {
        content: {
          newPhone: undefined,
          newUserId: 'US.2',
          previousUserId: 'US.1',
          systemType: 'user_changed_user_id'
        },
        from: { phone: undefined }
      }
    ])
  })

  it('returns the group of a message', () => {
    expect(parseMessage({ group_id: 'GROUP', text: { body: 'Hi' }, type: 'text' })).toMatchObject({
      from: { phone: '1555' },
      groupId: 'GROUP'
    })
  })

  it('returns the context and the ad', () => {
    expect(
      parseMessage({
        context: { from: '1', id: 'wamid.0', referred_product: { catalog_id: 'C' } },
        referral: { ctwa_clid: 'CLICK', source_id: 'AD' },
        text: { body: 'Hi' },
        type: 'text'
      })
    ).toMatchObject({
      context: { forwarded: false, messageId: 'wamid.0', referredProduct: { catalogId: 'C' } },
      referral: { clickId: 'CLICK', sourceId: 'AD' }
    })
  })

  it('returns every event of every entry, with its own contact', () => {
    const text = { text: { body: 'Hi' }, type: 'text' }
    const other = { ...contact, profile: { name: 'OTHER' }, user_id: 'US.2', wa_id: '1666' }
    const messages = [
      { ...message, ...text },
      { ...message, ...text, from: '1666', from_user_id: 'US.2', id: 'wamid.2' }
    ]
    const statuses = [{ id: 'wamid.3', status: 'read', timestamp: '1700000000' }]
    const first = payload(
      change({ contacts: [contact, other], messages, metadata }),
      change({ metadata: { phone_number_id: 'OTHER_PHONE' }, statuses })
    )
    const body = {
      ...first,
      entry: [
        ...first.entry,
        { changes: [change({ event: 'APPROVED' }, 'message_template_status_update')], id: 'OTHER' }
      ]
    }

    expect(parseWebhook(body)).toMatchObject([
      { from: { name: 'NAME' }, messageId: 'wamid.1' },
      { from: { name: 'OTHER' }, messageId: 'wamid.2' },
      { messageId: 'wamid.3', phoneNumberId: 'OTHER_PHONE', status: 'read', type: 'status' },
      {
        businessAccountId: 'OTHER',
        field: 'message_template_status_update',
        raw: { event: 'APPROVED' },
        type: 'unknown'
      }
    ])
  })

  it('returns why a message failed', () => {
    const status = {
      errors: [{ code: 131_047, error_data: { details: 'D' }, message: 'M', title: 'T' }],
      id: 'wamid.1',
      pricing: { billable: false, category: 'utility', pricing_model: 'PMP', type: 'regular' },
      recipient_id: '1555',
      recipient_user_id: 'US.1',
      status: 'failed',
      timestamp: '1700000000'
    }
    expect(parseOne(payload(change({ metadata, statuses: [status] })))).toMatchObject({
      errors: [{ category: 'window_closed', details: 'D', metaCode: 131_047, retryable: false }],
      pricing: { billable: false, category: 'utility', model: 'PMP', type: 'regular' },
      recipient: { phone: '1555', userId: 'US.1' },
      status: 'failed'
    })
  })

  it('does not give a status the contact of another one', () => {
    const status = { recipient_id: '1555', status: 'sent', timestamp: '1700000000' }
    const statuses = [
      { ...status, id: 'wamid.1' },
      { ...status, id: 'wamid.2', recipient_id: '1666', status: 'failed' }
    ]
    const events = parseWebhook(payload(change({ contacts: [contact], metadata, statuses })))
    expect(events).toMatchObject([
      { recipient: { name: 'NAME', phone: '1555', userId: 'US.1' } },
      { recipient: { name: undefined, phone: '1666', userId: undefined } }
    ])
  })

  it('does not confuse a group with a phone number', () => {
    const status = {
      id: 'wamid.1',
      recipient_id: 'GROUP',
      recipient_participant_id: '1555',
      recipient_type: 'group',
      status: 'read',
      timestamp: '1700000000'
    }
    expect(parseOne(payload(change({ metadata, statuses: [status] })))).toMatchObject({
      recipient: { groupId: 'GROUP', phone: '1555' }
    })
  })

  it('returns errors that do not belong to a message', () => {
    expect(parseOne(payload(change({ errors: [{ code: 130_429 }], metadata })))).toMatchObject({
      errors: [{ category: 'rate_limit' }],
      type: 'error'
    })
  })

  it.each([
    undefined,
    null,
    'text',
    [],
    {},
    { object: 'page' },
    { object: 'whatsapp_business_account' },
    { entry: [null, {}, { changes: 'x' }], object: 'whatsapp_business_account' }
  ])('ignores %j', (body) => {
    expect(parseWebhook(body)).toEqual([])
  })

  it.each([
    change({}),
    {},
    change({ messages: [{}], metadata }),
    change({ messages: 'x', metadata, statuses: [null] }),
    change({ metadata, statuses: [{ id: 1 }] })
  ])('keeps %j as unknown', (value) => {
    expect(parseOne(payload(value)).type).toBe('unknown')
  })
})

describe('parseFlowReply', () => {
  const schema = z.object({ age: z.coerce.number() })

  it('returns the answers with the type of the schema', async () => {
    const content = { data: { age: '30' }, responseJson: '', type: 'flowReply' as const }
    const result = await parseFlowReply(content, schema)
    expect(result._unsafeUnwrap()).toEqual({ age: 30 })
  })

  it('returns an error when there are no answers', async () => {
    const result = await parseFlowReply({ responseJson: '{broken', type: 'flowReply' }, schema)
    expect(result._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR')
  })
})

describe('verifySignature', () => {
  const appSecret = 'APP_SECRET'
  const rawBody = '{"text":"ñ 👍"}'
  const signature = `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`

  it('accepts the body as text or bytes', () => {
    expect(verifySignature({ appSecret, rawBody, signature })).toBe(true)
    expect(
      verifySignature({ appSecret, rawBody: new TextEncoder().encode(rawBody), signature })
    ).toBe(true)
  })

  it.each([
    { signature: undefined },
    { signature: null },
    { signature: '' },
    { signature: 'sha256=' },
    { signature: signature.replace('sha256=', '') },
    { rawBody: `${rawBody} ` },
    { appSecret: 'OTHER' },
    { appSecret: '', signature: `sha256=${createHmac('sha256', '').update(rawBody).digest('hex')}` }
  ])('rejects %j', (override) => {
    expect(verifySignature({ appSecret, rawBody, signature, ...override })).toBe(false)
  })
})

describe('verifyChallenge', () => {
  const query = { 'hub.challenge': '123', 'hub.mode': 'subscribe', 'hub.verify_token': 'VERIFY' }

  it('returns the challenge', () => {
    expect(verifyChallenge({ query, verifyToken: 'VERIFY' })).toBe('123')
  })

  it.each([
    [query, 'OTHER'],
    [{ ...query, 'hub.mode': 'unsubscribe' }, 'VERIFY'],
    [{ ...query, 'hub.verify_token': undefined }, ''],
    [{ ...query, 'hub.verify_token': '' }, ''],
    [{}, 'VERIFY']
  ])('rejects %j with the token "%s"', (invalid, verifyToken) => {
    expect(verifyChallenge({ query: invalid, verifyToken })).toBeUndefined()
  })
})
