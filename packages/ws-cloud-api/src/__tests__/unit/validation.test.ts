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
  const media = { id: 'M' }

  it('accepts valid messages', async () => {
    const fetch = mockFetch(...Array.from({ length: 15 }, () => json(SENT)))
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
