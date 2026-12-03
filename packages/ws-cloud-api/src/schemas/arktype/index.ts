import { type } from 'arktype'

import type { Schemas } from '@/core/config'

const nonEmpty = 'string > 0'
const footer = type({ text: '0 < string <= 60' })
const textHeader = type({ text: '0 < string <= 60', type: "'text'" })

const media = type({ id: nonEmpty, 'link?': 'undefined' }).or({
  'id?': 'undefined',
  link: 'string.url'
})
const mediaWithCaption = media.and({ 'caption?': 'string <= 1024 | undefined' })
const documentMedia = media.and({ 'filename?': 'string > 0 | undefined' })

const header = textHeader
  .or({ image: media, type: "'image'" })
  .or({ type: "'video'", video: media })
  .or({ document: documentMedia, type: "'document'" })

const request = type({
  'context?': { message_id: nonEmpty },
  messaging_product: "'whatsapp'",
  recipient_type: "'individual'"
}).and(
  type({ 'recipient?': 'undefined', to: nonEmpty }).or({
    recipient: '/^[A-Z]{2}\\.(ENT\\.)?[A-Za-z0-9]{1,128}$/',
    'to?': 'undefined'
  })
)

const contact = type({
  'birthday?': '/^\\d{4}-\\d{2}-\\d{2}$/ | undefined',
  'emails?': type({ email: nonEmpty }).array().or('undefined'),
  name: { formatted_name: nonEmpty },
  'phones?': type({ phone: nonEmpty }).array().or('undefined'),
  'urls?': type({ url: nonEmpty }).array().or('undefined')
})

const replyButton = type({
  reply: { id: '0 < string <= 256', title: '0 < string <= 20' },
  type: "'reply'"
})

const listSection = type({
  rows: type({
    'description?': 'string <= 72 | undefined',
    id: '0 < string <= 200',
    title: '0 < string <= 24'
  })
    .array()
    .atLeastLength(1),
  title: '0 < string <= 24'
})

const listSections = listSection
  .array()
  .atLeastLength(1)
  .atMostLength(10)
  .narrow((sections, context) => {
    const rows = sections.reduce((total, section) => total + section.rows.length, 0)
    return rows <= 10 || context.mustBe('at most 10 rows in total')
  })

const flowParameters = type({
  'flow_action?': "'navigate' | 'data_exchange' | undefined",
  'flow_action_payload?': 'object | undefined',
  flow_cta: nonEmpty,
  flow_message_version: "'3'",
  'flow_token?': 'string > 0 | undefined',
  'mode?': "'draft' | 'published' | undefined"
}).and(
  type({ flow_id: nonEmpty, 'flow_name?': 'undefined' }).or({
    'flow_id?': 'undefined',
    flow_name: nonEmpty
  })
)

/**
 * Checks the limits that Meta documents before sending a request. Pass them to the client, and
 * replace any of them with your own from another library.
 *
 * @example
 * new WhatsAppClient({ token, phoneNumberId, schemas })
 */
const schemas = {
  'messages.audio': request.and({
    audio: media.and({ 'voice?': 'boolean | undefined' }),
    type: "'audio'"
  }),
  'messages.contacts': request.and({
    contacts: contact.array().atLeastLength(1),
    type: "'contacts'"
  }),
  'messages.document': request.and({
    document: mediaWithCaption.and(documentMedia),
    type: "'document'"
  }),
  'messages.image': request.and({ image: mediaWithCaption, type: "'image'" }),
  'messages.interactive.button': request.and({
    interactive: {
      action: { buttons: replyButton.array().atLeastLength(1).atMostLength(3) },
      body: { text: '0 < string <= 1024' },
      'footer?': footer.or('undefined'),
      'header?': header.or('undefined'),
      type: "'button'"
    }
  }),
  'messages.interactive.cta_url': request.and({
    interactive: {
      action: {
        name: "'cta_url'",
        parameters: { display_text: '0 < string <= 20', url: 'string.url' }
      },
      body: { text: '0 < string <= 1024' },
      'footer?': footer.or('undefined'),
      'header?': header.or('undefined'),
      type: "'cta_url'"
    }
  }),
  'messages.interactive.flow': request.and({
    interactive: {
      action: { name: "'flow'", parameters: flowParameters },
      body: { text: '0 < string <= 1024' },
      'footer?': footer.or('undefined'),
      'header?': header.or('undefined'),
      type: "'flow'"
    }
  }),
  'messages.interactive.list': request.and({
    interactive: {
      action: { button: '0 < string <= 20', sections: listSections },
      body: { text: '0 < string <= 4096' },
      'footer?': footer.or('undefined'),
      'header?': textHeader.or('undefined'),
      type: "'list'"
    }
  }),
  'messages.template': request.and({
    template: {
      'components?': 'object[] | undefined',
      language: { code: nonEmpty },
      name: nonEmpty
    },
    type: "'template'"
  }),
  'messages.text': request.and({
    text: { body: '0 < string <= 4096', 'preview_url?': 'boolean | undefined' },
    type: "'text'"
  }),
  'messages.video': request.and({ type: "'video'", video: mediaWithCaption }),
  'templates.create': type({
    category: "'AUTHENTICATION' | 'MARKETING' | 'UTILITY'",
    components: 'object[] > 0',
    language: nonEmpty,
    name: '/^[a-z0-9_]{1,512}$/'
  }),
  'templates.edit': type({
    'category?': "'AUTHENTICATION' | 'MARKETING' | 'UTILITY' | undefined",
    'components?': type('object[] > 0').or('undefined')
  }).narrow(
    (changes, context) =>
      Object.values(changes).some((value) => value !== undefined) ||
      context.mustBe('at least one change')
  )
} satisfies Schemas

export { schemas }
