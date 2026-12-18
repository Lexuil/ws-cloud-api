import { describe, expect, it } from 'vite-plus/test'
import { parseWebhook } from 'ws-cloud-api/webhooks'

import { toBubble } from '@/lib/bubble'
import { createCurl, createSnippet, createWebhookSnippet, formatLiteral } from '@/lib/code'
import { getPath, setPath } from '@/lib/data'
import { parseRichText } from '@/lib/rich-text'
import { matchesQuery } from '@/lib/search'
import { Simulator } from '@/lib/simulator'
import { createMessageComponents } from '@/lib/templates'
import { createMessageWebhook, replies, samples } from '@/lib/webhooks'
import { findOperation } from '@/operations'

describe('paths', () => {
  it('changes a nested value without changing the original', () => {
    const value = { changes: { name: 'A' }, id: '1' }
    expect(setPath(value, 'changes.name', 'B')).toEqual({ changes: { name: 'B' }, id: '1' })
    expect(setPath(value, 'changes.name', undefined)).toEqual({ id: '1' })
    expect(value.changes.name).toBe('A')
    expect(getPath(value, 'changes.name')).toBe('A')
    expect(getPath(value, 'other.name')).toBeUndefined()
  })
})

describe('code', () => {
  it('writes literals that keep their value', () => {
    const value = { 'a-b': ["it's", 'line\nbreak', String.raw`\n`], b: undefined, c: [{ d: 1 }] }
    const text = formatLiteral(value)
    expect(text).not.toContain('undefined')
    // oxlint-disable-next-line typescript/no-implied-eval, no-new-func, typescript/no-unsafe-call
    expect(new Function(`return ${text}`)()).toEqual({ 'a-b': value['a-b'], c: value.c })
  })

  it('writes the call of an operation', () => {
    const operation = findOperation('webhooks.subscribe')
    const snippet = operation && createSnippet(operation, [undefined], { isValidated: false })
    expect(snippet?.call).toContain('await whatsapp.webhooks.subscribe()')
    expect(snippet?.file).toContain(snippet?.call)
  })

  it('writes a request without the token', () => {
    const curl = createCurl({
      body: { kind: 'json', value: { text: "it's" } },
      headers: { Authorization: 'Bearer ••••••' },
      method: 'POST',
      url: 'https://graph.facebook.com/v26.0/1/messages'
    })
    expect(curl).toContain('"Authorization: Bearer $WS_TOKEN"')
    expect(curl).toContain(String.raw`it'\''s`)
  })
})

describe('rich text', () => {
  it('finds the styles of WhatsApp', () => {
    expect(parseRichText('a *b* _c_ ~d~ ```e``` https://f.com 2*3*4')).toEqual([
      { style: 'plain', text: 'a ' },
      { style: 'bold', text: 'b' },
      { style: 'plain', text: ' ' },
      { style: 'italic', text: 'c' },
      { style: 'plain', text: ' ' },
      { style: 'strike', text: 'd' },
      { style: 'plain', text: ' ' },
      { style: 'code', text: 'e' },
      { style: 'plain', text: ' ' },
      { style: 'link', text: 'https://f.com' },
      { style: 'plain', text: ' 2*3*4' }
    ])
  })
})

describe('webhooks', () => {
  it.each(samples)('parses the sample "$name"', ({ name, payload }) => {
    const events = parseWebhook(payload())
    expect(events.length).toBeGreaterThan(0)
    expect(events.some(({ type }) => type === 'unknown')).toBe(name === 'Something new')
    expect(createWebhookSnippet(events)).toContain('parseWebhook')
  })

  it.each([
    ['address', replies.address({ city: 'Mumbai' }), 'addressReply'],
    ['contactInfo', replies.contactInfo(), 'contacts'],
    ['location', replies.location(), 'location'],
    ['templateButton', replies.templateButton('P', 'T'), 'templateButton']
  ])('creates a reply of the type %s', (_name, content, type) => {
    expect(parseWebhook(createMessageWebhook('wamid.1', content))).toMatchObject([
      { content: { type } }
    ])
  })
})

describe('templates', () => {
  const { templates } = new Simulator()

  it('fills the variables that the template has', () => {
    const template = templates.find(({ name }) => name === 'monthly_offer') ?? {}
    const components = createMessageComponents(template, 'https://example.com/a.png')
    const bubble = toBubble(
      {
        template: { components, language: { code: 'en_US' }, name: 'monthly_offer' },
        type: 'template'
      },
      templates
    )
    expect(bubble.text).toContain('Ana, the coffee')
    expect(bubble.media).toMatchObject({ kind: 'image', link: 'https://example.com/a.png' })
    expect(bubble.actions.map(({ label }) => label)).toEqual(['Yes, please', 'Stop promotions'])
  })

  it('tells when it does not know a template', () => {
    expect(
      toBubble({ template: { language: { code: 'es' }, name: 'other' }, type: 'template' }, []).note
    ).toBeDefined()
  })
})

describe('matchesQuery', () => {
  const texts = ['pedido_enviado', 'es_CO · APPROVED', 'Tu código llega mañana', undefined]

  it.each(['', 'pedido env', 'PEDIDO_ENVIADO', 'codigo', 'approved pedido', 'es_co'])(
    'finds "%s"',
    (query) => {
      expect(matchesQuery(query, texts)).toBe(true)
    }
  )

  it('needs every word', () => {
    expect(matchesQuery('pedido rejected', texts)).toBe(false)
  })
})
