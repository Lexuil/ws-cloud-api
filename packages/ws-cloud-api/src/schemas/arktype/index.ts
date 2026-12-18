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

function coordinate(limit: number) {
  return type('string.numeric').narrow(
    (value, context) =>
      Math.abs(Number(value)) <= limit || context.mustBe(`between -${limit} and ${limit}`)
  )
}

// Not a union: its issues would mention the recipient in every problem of the message.
const request = type({
  'biz_opaque_callback_data?': 'string <= 512 | undefined',
  'context?': { message_id: nonEmpty },
  messaging_product: "'whatsapp'",
  'recipient?': '/^[A-Z]{2}\\.(ENT\\.)?[A-Za-z0-9]{1,128}$/ | undefined',
  recipient_type: "'individual'",
  'to?': 'string > 0 | undefined'
}).narrow(
  ({ recipient, to }, context) =>
    (recipient === undefined) !== (to === undefined) ||
    context.mustBe('sent to either a phone number or a user ID')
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

const body = type({ text: '0 < string <= 1024' })

const mediaCard = type({
  'body?': type({ text: '0 < string <= 160' }).or('undefined'),
  card_index: '0 <= number.integer <= 9',
  header: type({ image: { link: 'string.url' }, type: "'image'" }).or({
    type: "'video'",
    video: { link: 'string.url' }
  }),
  type: "'cta_url'"
})

const urlCard = mediaCard.and({
  action: { name: "'cta_url'", parameters: { display_text: '0 < string <= 20', url: 'string.url' } }
})

const replyCard = mediaCard.and({
  action: {
    buttons: type({
      quick_reply: { id: '0 < string <= 256', title: '0 < string <= 20' },
      type: "'quick_reply'"
    })
      .array()
      .atLeastLength(1)
  }
})

const replyCards = replyCard
  .array()
  .narrow(
    (cards, context) =>
      new Set(cards.map((card) => card.action.buttons.length)).size <= 1 ||
      context.mustBe('cards with the same number of buttons')
  )

const productCard = type({
  action: { catalog_id: nonEmpty, product_retailer_id: nonEmpty },
  card_index: '0 <= number.integer <= 9',
  type: "'product'"
})

const productCards = productCard
  .array()
  .narrow(
    (cards, context) =>
      new Set(cards.map((card) => card.action.catalog_id)).size <= 1 ||
      context.mustBe('products of the same catalog')
  )

const productSections = type({
  product_items: type({ product_retailer_id: nonEmpty }).array().atLeastLength(1),
  title: '0 < string <= 24'
})
  .array()
  .atLeastLength(1)
  .narrow((sections, context) => {
    const products = sections.reduce((total, section) => total + section.product_items.length, 0)
    return products <= 30 || context.mustBe('at most 30 products in total')
  })

const flowCategory = type.enumerated(
  'SIGN_UP',
  'SIGN_IN',
  'APPOINTMENT_BOOKING',
  'LEAD_GENERATION',
  'CONTACT_US',
  'CUSTOMER_SUPPORT',
  'SURVEY',
  'OTHER'
)

function hasChanges(changes: object, context: { mustBe: (expected: string) => false }): boolean {
  return (
    Object.values(changes).some((value) => value !== undefined) ||
    context.mustBe('at least one change')
  )
}

/**
 * Checks the limits that Meta documents before sending a request. Pass them to the client, and
 * replace any of them with your own from another library.
 *
 * @example
 * new WhatsAppClient({ token, phoneNumberId, schemas })
 */
const schemas = {
  'flows.create': type({
    categories: flowCategory.array().atLeastLength(1),
    'clone_flow_id?': 'string > 0 | undefined',
    'endpoint_uri?': 'string.url | undefined',
    'flow_json?': 'string.json | undefined',
    name: nonEmpty,
    'publish?': 'boolean | undefined'
  }).narrow(
    (flow, context) =>
      flow.publish !== true ||
      flow.flow_json !== undefined ||
      context.mustBe('a Flow with JSON to be published')
  ),
  'flows.update': type({
    'application_id?': 'string > 0 | undefined',
    'categories?': flowCategory.array().atLeastLength(1).or('undefined'),
    'endpoint_uri?': 'string.url | undefined',
    'name?': 'string > 0 | undefined'
  }).narrow(hasChanges),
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
  'messages.interactive.address_message': request.and({
    interactive: {
      action: {
        name: "'address_message'",
        parameters: {
          country: '/^[A-Z]{2}$/',
          'saved_addresses?': type({ id: nonEmpty, value: 'object' }).array().or('undefined'),
          'validation_errors?': 'object | undefined',
          'values?': 'object | undefined'
        }
      },
      body,
      'footer?': footer.or('undefined'),
      'header?': header.or('undefined'),
      type: "'address_message'"
    }
  }),
  'messages.interactive.button': request.and({
    interactive: {
      action: { buttons: replyButton.array().atLeastLength(1).atMostLength(3) },
      body,
      'footer?': footer.or('undefined'),
      'header?': header.or('undefined'),
      type: "'button'"
    }
  }),
  'messages.interactive.carousel': request.and({
    interactive: {
      action: {
        cards: type('2 <= object[] <= 10').and(urlCard.array().or(replyCards).or(productCards))
      },
      body,
      type: "'carousel'"
    }
  }),
  'messages.interactive.catalog_message': request.and({
    interactive: {
      action: {
        name: "'catalog_message'",
        'parameters?': type({ thumbnail_product_retailer_id: nonEmpty }).or('undefined')
      },
      body,
      'footer?': footer.or('undefined'),
      type: "'catalog_message'"
    }
  }),
  'messages.interactive.cta_url': request.and({
    interactive: {
      action: {
        name: "'cta_url'",
        parameters: { display_text: '0 < string <= 20', url: 'string.url' }
      },
      body,
      'footer?': footer.or('undefined'),
      'header?': header.or('undefined'),
      type: "'cta_url'"
    }
  }),
  'messages.interactive.flow': request.and({
    interactive: {
      action: { name: "'flow'", parameters: flowParameters },
      body,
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
  'messages.interactive.location_request_message': request.and({
    interactive: { action: { name: "'send_location'" }, body, type: "'location_request_message'" }
  }),
  'messages.interactive.product': request.and({
    interactive: {
      action: { catalog_id: nonEmpty, product_retailer_id: nonEmpty },
      'body?': body.or('undefined'),
      'footer?': footer.or('undefined'),
      type: "'product'"
    }
  }),
  'messages.interactive.product_list': request.and({
    interactive: {
      action: { catalog_id: nonEmpty, sections: productSections },
      body,
      'footer?': footer.or('undefined'),
      header: textHeader,
      type: "'product_list'"
    }
  }),
  'messages.interactive.request_contact_info': request.and({
    interactive: {
      action: { name: "'request_contact_info'" },
      body,
      type: "'request_contact_info'"
    }
  }),
  'messages.location': request.and({
    location: {
      'address?': 'string | undefined',
      latitude: coordinate(90),
      longitude: coordinate(180),
      'name?': 'string | undefined'
    },
    type: "'location'"
  }),
  'messages.reaction': request.and({
    reaction: { emoji: 'string', message_id: nonEmpty },
    type: "'reaction'"
  }),
  'messages.sticker': request.and({ sticker: media, type: "'sticker'" }),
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
  'phoneNumbers.updateAutomation': type({
    'commands?': type({
      command_description: '0 < string <= 256',
      command_name: '0 < string <= 32'
    })
      .array()
      .atMostLength(30)
      .narrow(
        (commands, context) =>
          new Set(commands.map(({ command_name }) => command_name)).size === commands.length ||
          context.mustBe('a list of commands with unique names')
      )
      .or('undefined'),
    'enable_welcome_message?': 'boolean | undefined',
    'prompts?': type('0 < string <= 80').array().atMostLength(4).or('undefined')
  }),
  'profile.update': type({
    'about?': 'string | undefined',
    'address?': 'string <= 256 | undefined',
    'description?': 'string | undefined',
    'email?': 'string | undefined',
    messaging_product: "'whatsapp'",
    'profile_picture_handle?': 'string > 0 | undefined',
    'vertical?': 'string > 0 | undefined',
    'websites?': 'string[] | undefined'
  }),
  'qrCodes.save': type({
    'code?': 'string > 0 | undefined',
    'generate_qr_image?': "'SVG' | 'PNG' | undefined",
    prefilled_message: '0 < string <= 140'
  }),
  'templates.create': type({
    category: "'AUTHENTICATION' | 'MARKETING' | 'UTILITY'",
    components: 'object[] > 0',
    language: nonEmpty,
    name: '/^[a-z0-9_]{1,512}$/'
  }),
  'templates.createFromLibrary': type({
    category: "'AUTHENTICATION' | 'MARKETING' | 'UTILITY'",
    language: nonEmpty,
    'library_template_body_inputs?': 'object | undefined',
    'library_template_button_inputs?': type({ type: nonEmpty }).array().or('undefined'),
    library_template_name: nonEmpty,
    name: '/^[a-z0-9_]{1,512}$/'
  }),
  'templates.edit': type({
    'category?': "'AUTHENTICATION' | 'MARKETING' | 'UTILITY' | undefined",
    'components?': type('object[] > 0').or('undefined')
  }).narrow(hasChanges)
} satisfies Schemas

export { schemas }
