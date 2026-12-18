import type { Data } from './data'

import { asData, asList, asText } from './data'
import { fillVariables, getComponent } from './templates'
import { replies } from './webhooks'

interface Media {
  kind: 'image' | 'video' | 'audio' | 'document' | 'sticker'
  link?: string
  id?: string
  filename?: string
}

/** What happens when the user taps a button. `reply` is what they send. */
interface Action {
  label: string
  icon: 'reply' | 'link' | 'flow' | 'location' | 'contact' | 'copy' | 'catalog' | 'phone'
  url?: string
  reply?: Data
  /** What the user sees in their own chat after the reply. */
  echo?: string
}

interface Section {
  title?: string
  rows: { title: string; description?: string; reply: Data }[]
}

interface Card {
  media?: Media
  text?: string
  product?: string
  actions: Action[]
}

/** A message as WhatsApp shows it. */
interface Bubble {
  media?: Media
  header?: string
  text?: string
  footer?: string
  location?: { name?: string; address?: string; latitude: string; longitude: string }
  contacts?: { name: string; details: string[] }[]
  /** IDs of products in a catalog. */
  products?: string[]
  previewUrl?: string
  cards?: Card[]
  list?: { button: string; sections: Section[] }
  actions: Action[]
  /** Why the content is not complete. */
  note?: string
}

function toMedia(kind: Media['kind'], value: unknown): Media {
  const source = asData(value)
  return {
    filename: asText(source['filename']),
    id: asText(source['id']),
    kind,
    link: asText(source['link'])
  }
}

function toMediaKind(type: unknown): Media['kind'] | undefined {
  return (['image', 'video', 'audio', 'document', 'sticker'] as const).find((kind) => kind === type)
}

function readText(value: unknown): string | undefined {
  return asText(asData(value)['text'])
}

function replyAction(id: unknown, title: unknown): Action {
  const label = asText(title) ?? 'Button'
  return { echo: label, icon: 'reply', label, reply: replies.button(asText(id) ?? '', label) }
}

function orderAction(label: string, catalogId: unknown, productIds: string[]): Action {
  return {
    echo: `🛒 ${productIds.length} ${productIds.length === 1 ? 'product' : 'products'}`,
    icon: 'catalog',
    label,
    reply: replies.order(asText(catalogId) ?? '', productIds)
  }
}

function toCard(value: unknown): Card {
  const card = asData(value)
  const action = asData(card['action'])
  const header = asData(card['header'])
  const kind = toMediaKind(header['type'])
  const product = asText(action['product_retailer_id'])
  if (product !== undefined) {
    return { actions: [orderAction('View', action['catalog_id'], [product])], product }
  }
  const parameters = asData(action['parameters'])
  const buttons = asList(action['buttons']).map((item) => asData(asData(item)['quick_reply']))
  return {
    actions:
      buttons.length > 0
        ? buttons.map((button) => replyAction(button['id'], button['title']))
        : [
            {
              icon: 'link',
              label: asText(parameters['display_text']) ?? 'Button',
              url: asText(parameters['url'])
            }
          ],
    media: kind && toMedia(kind, header[kind]),
    text: readText(card['body'])
  }
}

function toInteractiveBubble(interactive: Data): Bubble {
  const action = asData(interactive['action'])
  const parameters = asData(action['parameters'])
  const header = asData(interactive['header'])
  const kind = toMediaKind(header['type'])
  const bubble: Bubble = {
    actions: [],
    footer: readText(interactive['footer']),
    header: asText(header['text']),
    media: kind && toMedia(kind, header[kind]),
    text: readText(interactive['body'])
  }

  switch (interactive['type']) {
    case 'button': {
      bubble.actions = asList(action['buttons'])
        .map((item) => asData(asData(item)['reply']))
        .map((button) => replyAction(button['id'], button['title']))
      break
    }
    case 'list': {
      bubble.list = {
        button: asText(action['button']) ?? 'Options',
        sections: asList(action['sections'])
          .map(asData)
          .map((section) => ({
            rows: asList(section['rows'])
              .map(asData)
              .map((row) => {
                const title = asText(row['title']) ?? 'Option'
                const description = asText(row['description'])
                return {
                  description,
                  reply: replies.list(asText(row['id']) ?? '', title, description),
                  title
                }
              }),
            title: asText(section['title'])
          }))
      }
      break
    }
    case 'cta_url': {
      const label = asText(parameters['display_text']) ?? 'Button'
      bubble.actions = [{ icon: 'link', label, url: asText(parameters['url']) }]
      break
    }
    case 'flow': {
      const token = asText(parameters['flow_token'])
      bubble.actions = [
        {
          echo: 'Response sent',
          icon: 'flow',
          label: asText(parameters['flow_cta']) ?? 'Open',
          reply: replies.flow({
            ...(token === undefined ? {} : { flow_token: token }),
            date: '2026-12-24',
            time: '10:00'
          })
        }
      ]
      break
    }
    case 'carousel': {
      bubble.cards = asList(action['cards']).map(toCard)
      break
    }
    case 'product': {
      const product = asText(action['product_retailer_id']) ?? ''
      bubble.products = [product]
      bubble.actions = [orderAction('View', action['catalog_id'], [product])]
      break
    }
    case 'product_list': {
      const products = asList(action['sections'])
        .flatMap((section) => asList(asData(section)['product_items']))
        .map((item) => asText(asData(item)['product_retailer_id']) ?? '')
      bubble.products = products
      bubble.actions = [orderAction('View items', action['catalog_id'], products)]
      break
    }
    case 'catalog_message': {
      bubble.products = [asText(parameters['thumbnail_product_retailer_id']) ?? 'Your catalog']
      bubble.actions = [orderAction('View catalog', 'CATALOG_ID', ['SKU-1'])]
      break
    }
    case 'location_request_message': {
      bubble.actions = [
        { echo: '📍 Home', icon: 'location', label: 'Send location', reply: replies.location() }
      ]
      break
    }
    case 'request_contact_info': {
      bubble.actions = [
        {
          echo: '👤 My phone number',
          icon: 'contact',
          label: 'Share phone number',
          reply: replies.contactInfo()
        }
      ]
      break
    }
    case 'address_message': {
      bubble.actions = [
        {
          echo: 'Address sent',
          icon: 'location',
          label: 'Provide address',
          reply: replies.address({
            ...asData(parameters['values']),
            city: 'Mumbai',
            in_pin_code: '400063'
          })
        }
      ]
      break
    }
    default: {
      break
    }
  }
  return bubble
}

/** Shows the definition of a template, with the values of a message if there are any. */
function toTemplateBubble(template: Data, message: Data = {}): Bubble {
  const header = getComponent(template, 'HEADER')
  const body = getComponent(template, 'BODY')
  const getParameters = (type: string): unknown[] =>
    asList(getComponent(message, type)?.['parameters'])
  const kind = toMediaKind(asText(header?.['format'])?.toLowerCase())
  const headerParameter = asData(getParameters('HEADER').at(0))
  const messageButtons = asList(message['components'])
    .map(asData)
    .filter((component) => component['type'] === 'button')
  const headerText = asText(header?.['text'])

  return {
    actions: asList(getComponent(template, 'BUTTONS')?.['buttons'])
      .map(asData)
      .map((button, index): Action => {
        const label = asText(button['text']) ?? 'Copy code'
        const parameters = asList(
          messageButtons.find((item) => Number(item['index']) === index)?.['parameters']
        )
        const url = asText(button['url'])
        if (button['type'] === 'QUICK_REPLY') {
          const payload = asText(asData(parameters.at(0))['payload']) ?? label
          return {
            echo: label,
            icon: 'reply',
            label,
            reply: replies.templateButton(payload, label)
          }
        }
        if (url?.startsWith('https://www.whatsapp.com/otp/') === true || url === undefined) {
          const icon = button['type'] === 'PHONE_NUMBER' ? 'phone' : 'copy'
          return { icon, label }
        }
        return { icon: 'link', label, url: fillVariables(url, parameters) }
      }),
    footer: asText(getComponent(template, 'FOOTER')?.['text']),
    header: headerText && fillVariables(headerText, getParameters('HEADER')),
    media: kind && toMedia(kind, headerParameter[kind]),
    text: fillVariables(asText(body?.['text']) ?? '', getParameters('BODY'))
  }
}

/** Reads a message in the format of the Cloud API, as it is sent to Meta. */
function toBubble(message: Data, templates: Data[]): Bubble {
  const type = asText(message['type']) ?? ''
  const content = asData(message[type])
  const kind = toMediaKind(type)
  if (kind !== undefined) {
    return { actions: [], media: toMedia(kind, content), text: asText(content['caption']) }
  }

  switch (type) {
    case 'text': {
      const text = asText(content['body'])
      const previewUrl =
        content['preview_url'] === true ? text?.match(/https?:\/\/[^\s]+/)?.[0] : undefined
      return { actions: [], previewUrl, text }
    }
    case 'location': {
      return {
        actions: [],
        location: {
          address: asText(content['address']),
          latitude: String(content['latitude']),
          longitude: String(content['longitude']),
          name: asText(content['name'])
        }
      }
    }
    case 'contacts': {
      const contacts = asList(message['contacts']).map(asData)
      return {
        actions: [],
        contacts: contacts.map((contact) => ({
          details: [
            asText(asData(contact['org'])['company']),
            ...asList(contact['phones']).map((item) => asText(asData(item)['phone'])),
            ...asList(contact['emails']).map((item) => asText(asData(item)['email']))
          ].filter((detail) => detail !== undefined),
          name: asText(asData(contact['name'])['formatted_name']) ?? 'Contact'
        }))
      }
    }
    case 'interactive': {
      return toInteractiveBubble(content)
    }
    case 'template': {
      const language = asData(content['language'])['code']
      const template = templates.find(
        (item) => item['name'] === content['name'] && item['language'] === language
      )
      return template === undefined
        ? {
            actions: [],
            note: 'The playground does not know the content of this template. Choose it from the account to see it.',
            text: `Template *${asText(content['name']) ?? ''}*`
          }
        : toTemplateBubble(template, content)
    }
    default: {
      return { actions: [], note: `There is no preview for "${type}".` }
    }
  }
}

export { toBubble, toTemplateBubble }
export type { Action, Bubble, Media }
