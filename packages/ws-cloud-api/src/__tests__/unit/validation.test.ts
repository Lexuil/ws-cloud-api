import { type } from 'arktype'
import { describe, expect, it } from 'vite-plus/test'
import { z } from 'zod'

import { schemas } from '@/schemas/arktype'

import { getRequest, json, makeClient, mockFetch, SENT } from '../helpers'

const to = '15550001111'

function rows(count: number): { id: string; title: string }[] {
  return Array.from({ length: count }, (_value, index) => ({
    id: `${index}`,
    title: `Row ${index}`
  }))
}

const libraries = {
  arktype: type({ text: { body: 'string <= 5' } }),
  zod: z.object({ text: z.object({ body: z.string().max(5) }) })
}

describe.each(Object.entries(libraries))('validation with %s', (_name, schema) => {
  it('does not call Meta when the body is not valid', async () => {
    const fetch = mockFetch()
    const client = makeClient(fetch, { schemas: { 'messages.text': schema } })
    const result = await client.messages.sendText({ text: 'SECRET TEXT', to })

    expect(result._unsafeUnwrapErr()).toMatchObject({
      code: 'VALIDATION_ERROR',
      issues: [{ message: expect.any(String) }],
      message: 'Invalid data in: text.body'
    })
    expect(fetch).not.toHaveBeenCalled()
  })

  it('sends the original body, including fields that the schema does not know', async () => {
    const fetch = mockFetch(json(SENT))
    const client = makeClient(fetch, { schemas: { 'messages.text': schema } })
    await client.messages.sendText({ text: 'Hi', to })
    expect(getRequest(fetch).body).toMatchObject({ messaging_product: 'whatsapp', to })
  })
})

describe('arktype preset', () => {
  it('only reports the problem of the message', async () => {
    const { messages } = makeClient(mockFetch(), { schemas })
    const buttons = [{ id: '1', title: 'A title that is too long' }]
    const result = await messages.sendButtons({ buttons, text: 'Hi', to })
    expect(result._unsafeUnwrapErr()).toMatchObject({
      issues: [{ message: expect.not.stringContaining('recipient') }]
    })
  })

  const media = { id: 'M' }
  const card = { media: { link: 'https://example.com/i', type: 'image' as const } }
  const urlCard = { ...card, buttonText: 'Go', url: 'https://example.com' }
  const reply = { id: '1', title: 'A' }
  const replyCard = { ...card, buttons: [reply] }
  const product = { catalogId: 'C', to }

  it('accepts valid messages', async () => {
    const fetch = mockFetch(...Array.from({ length: 29 }, () => json(SENT)))
    const { messages, templates } = makeClient(fetch, { schemas })
    const header = { image: media, type: 'image' as const }
    const results = [
      await messages.sendText({ text: 'Hi', to }),
      await messages.sendText({ recipient: 'US.13491208655302741918', text: 'Hi' }),
      await messages.sendText({ recipient: 'US.ENT.11815799212886844830', text: 'Hi' }),
      await messages.sendImage({ media, to }),
      await messages.sendVideo({ caption: 'C', media: { link: 'https://example.com/v' }, to }),
      await messages.sendAudio({ media, to }),
      await messages.sendDocument({ filename: 'a.pdf', media, to }),
      await messages.sendContacts({ contacts: [{ name: { formatted_name: 'N' } }], to }),
      await messages.sendButtons({ buttons: [{ id: '1', title: 'A' }], header, text: 'Hi', to }),
      await messages.sendList({
        buttonText: 'Open',
        sections: [{ rows: rows(10), title: 'S' }],
        text: 'Hi',
        to
      }),
      await messages.sendCtaUrl({ buttonText: 'Go', text: 'Hi', to, url: 'https://example.com' }),
      await messages.sendFlow({ buttonText: 'Start', flowId: 'F', text: 'Hi', to }),
      await messages.sendFlow({ buttonText: 'Start', flowName: 'F', text: 'Hi', to }),
      await messages.sendAuthTemplate({ code: '123456', language: 'es', name: 'otp', to }),
      await messages.sendSticker({ media, to }),
      await messages.sendLocation({ latitude: -90, longitude: 180, to }),
      await messages.sendReaction({ emoji: '👍', messageId: 'wamid.0', to }),
      await messages.removeReaction({ messageId: 'wamid.0', to }),
      await messages.sendCarousel({ cards: [urlCard, urlCard], text: 'Hi', to }),
      await messages.sendCarousel({ cards: [replyCard, replyCard], text: 'Hi', to }),
      await messages.sendProductCarousel({
        ...product,
        productRetailerIds: ['A', 'B'],
        text: 'Hi'
      }),
      await messages.sendProduct({ ...product, productRetailerId: 'A' }),
      await messages.sendProductList({
        ...product,
        header: 'H',
        sections: [{ productRetailerIds: ['A'], title: 'S' }],
        text: 'Hi'
      }),
      await messages.sendCatalog({ text: 'Hi', to }),
      await messages.sendCatalog({ text: 'Hi', thumbnailProductRetailerId: 'A', to }),
      await messages.requestLocation({ text: 'Hi', to }),
      await messages.requestContactInfo({ text: 'Hi', to }),
      await messages.requestAddress({ country: 'IN', text: 'Hi', to, values: { city: 'C' } }),
      await templates.edit('1', { category: 'UTILITY' })
    ]

    expect(results.filter((result) => result.isErr())).toEqual([])
  })

  it('rejects what Meta would reject', async () => {
    const fetch = mockFetch()
    const { messages, templates } = makeClient(fetch, { schemas })
    const button = { id: '1', title: 'A' }
    const results = [
      await messages.sendText({ text: '', to }),
      await messages.sendText({ text: 'a'.repeat(4097), to }),
      await messages.sendText({ text: 'Hi', to: '' }),
      await messages.sendImage({ caption: 'a'.repeat(1025), media, to }),
      await messages.sendImage({ media: { link: 'not a url' }, to }),
      await messages.sendContacts({ contacts: [], to }),
      await messages.sendButtons({ buttons: [button, button, button, button], text: 'Hi', to }),
      await messages.sendButtons({
        buttons: [{ ...button, title: 'a'.repeat(21) }],
        text: 'A',
        to
      }),
      await messages.sendList({
        buttonText: 'Open',
        sections: [
          { rows: rows(6), title: 'A' },
          { rows: rows(5), title: 'B' }
        ],
        text: 'Hi',
        to
      }),
      await messages.sendFlow({ buttonText: 'Start', flowId: '', text: 'Hi', to }),
      await messages.sendLocation({ latitude: 91, longitude: 0, to }),
      await messages.sendLocation({ latitude: 0, longitude: Number.NaN, to }),
      await messages.sendReaction({ emoji: '👍', messageId: '', to }),
      await messages.sendCarousel({ cards: [urlCard], text: 'Hi', to }),
      await messages.sendCarousel({
        cards: Array.from({ length: 11 }, () => urlCard),
        text: 'Hi',
        to
      }),
      await messages.sendCarousel({
        cards: [replyCard, { ...card, buttons: [reply, reply] }],
        text: 'Hi',
        to
      }),
      await messages.sendCarousel({
        cards: [urlCard, { ...urlCard, text: 'a'.repeat(161) }],
        text: 'Hi',
        to
      }),
      await messages.sendProductCarousel({ ...product, productRetailerIds: ['A'], text: 'Hi' }),
      await messages.sendProductList({
        ...product,
        header: 'H',
        sections: [{ productRetailerIds: Array.from({ length: 31 }, () => 'A'), title: 'S' }],
        text: 'Hi'
      }),
      await messages.requestLocation({ text: '', to }),
      await templates.create({
        category: 'UTILITY',
        components: [{ text: 'Hi', type: 'BODY' }],
        language: 'es',
        name: 'Not Valid'
      }),
      await templates.edit('1', {}),
      await templates.edit('1', { components: [] })
    ]

    expect(results.map((result) => (result.isErr() ? result.error.code : 'sent'))).toEqual(
      results.map(() => 'VALIDATION_ERROR')
    )
    expect(fetch).not.toHaveBeenCalled()
  })
})
