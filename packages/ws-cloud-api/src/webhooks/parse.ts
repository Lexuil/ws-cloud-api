import type { UnknownRecord } from '@/core/guards'

import { parseErrorDetails } from '@/core/errors'
import { asBoolean, asDate, asNumber, asRecord, asRecords, asString, isRecord } from '@/core/guards'

import type {
  AccountEventBase,
  IncomingMedia,
  MessageContent,
  MessageContext,
  MessageEvent,
  MessageReferral,
  ReceivedContact,
  StatusEvent,
  UserPreferenceEvent,
  WebhookEvent,
  WebhookUser
} from './types'

import { parseAccountEvent } from './parse-account'

interface ChangeContext {
  businessAccountId?: string
  phoneNumberId: string
  displayPhoneNumber?: string
  contacts: UnknownRecord[]
  /** The contact of the only event in the change. Its IDs can differ from the ones in the event. */
  onlyContact?: UnknownRecord
}

type ContactLookup = Pick<ChangeContext, 'contacts' | 'onlyContact'>

function findContact(
  { contacts, onlyContact }: ContactLookup,
  phone: string | undefined,
  userId: string | undefined
): UnknownRecord {
  const match = contacts.find(
    (contact) =>
      (userId !== undefined && contact['user_id'] === userId) ||
      (phone !== undefined && contact['wa_id'] === phone)
  )
  return match ?? onlyContact ?? {}
}

function parseUser(
  lookup: ContactLookup,
  ids: { phone?: string; userId?: string; parentUserId?: string }
): WebhookUser {
  const contact = findContact(lookup, ids.phone, ids.userId)
  const profile = asRecord(contact['profile'])

  return {
    name: asString(profile['name']),
    parentUserId: ids.parentUserId ?? asString(contact['parent_user_id']),
    phone: ids.phone ?? asString(contact['wa_id']),
    userId: ids.userId ?? asString(contact['user_id']),
    username: asString(profile['username'])
  }
}

function parseMedia(media: UnknownRecord): IncomingMedia | undefined {
  const mediaId = asString(media['id'])
  return mediaId === undefined
    ? undefined
    : { mediaId, mimeType: asString(media['mime_type']), sha256: asString(media['sha256']) }
}

function parseMediaContent(
  type: 'image' | 'video' | 'audio' | 'document' | 'sticker',
  value: UnknownRecord
): MessageContent | undefined {
  const media = parseMedia(value)
  if (media === undefined) {
    return undefined
  }
  const caption = asString(value['caption'])

  switch (type) {
    case 'audio': {
      return { ...media, type, voice: value['voice'] === true }
    }
    case 'sticker': {
      return { ...media, animated: value['animated'] === true, type }
    }
    case 'document': {
      return { ...media, caption, filename: asString(value['filename']), type }
    }
    default: {
      return { ...media, caption, type }
    }
  }
}

function parseJsonObject(json: string): Record<string, unknown> | undefined {
  try {
    const value: unknown = JSON.parse(json)
    return isRecord(value) ? value : undefined
  } catch {
    return undefined
  }
}

function parseFormReply(reply: UnknownRecord): MessageContent | undefined {
  const responseJson = asString(reply['response_json'])
  if (responseJson === undefined) {
    return undefined
  }
  const data = parseJsonObject(responseJson)
  if (reply['name'] !== 'address_message') {
    return { data, responseJson, type: 'flowReply' }
  }
  const values = data?.['values']
  return {
    responseJson,
    savedAddressId: asString(data?.['saved_address_id']),
    type: 'addressReply',
    values: isRecord(values) ? values : undefined
  }
}

/** Meta multiplies these prices by 1000. */
function parsePrice(value: unknown): number | undefined {
  const price = asNumber(value)
  return price === undefined ? undefined : price / 1000
}

function parseProduct(product: UnknownRecord): MessageContent | undefined {
  const productRetailerId = asString(product['retailer_id'])
  return productRetailerId === undefined
    ? undefined
    : {
        currency: asString(product['currency_code']),
        description: asString(product['description']),
        price: parsePrice(product['price_amount']),
        productRetailerId,
        salePrice: parsePrice(product['sale_price_amount']),
        title: asString(product['title']),
        type: 'product',
        url: asString(product['url'])
      }
}

function parseLocation(location: UnknownRecord): MessageContent | undefined {
  const latitude = asNumber(location['latitude'])
  const longitude = asNumber(location['longitude'])
  return latitude === undefined || longitude === undefined
    ? undefined
    : {
        address: asString(location['address']),
        latitude,
        longitude,
        name: asString(location['name']),
        type: 'location',
        url: asString(location['url'])
      }
}

function parseSharedContact(contact: UnknownRecord): ReceivedContact {
  const { name, org } = contact
  return {
    addresses: asRecords(contact['addresses']).map((address) => ({
      city: asString(address['city']),
      country: asString(address['country']),
      countryCode: asString(address['country_code']),
      state: asString(address['state']),
      street: asString(address['street']),
      type: asString(address['type']),
      zip: asString(address['zip'])
    })),
    birthday: asString(contact['birthday']),
    emails: asRecords(contact['emails']).map((email) => ({
      email: asString(email['email']),
      type: asString(email['type'])
    })),
    name: isRecord(name)
      ? {
          first: asString(name['first_name']),
          formatted: asString(name['formatted_name']),
          last: asString(name['last_name']),
          middle: asString(name['middle_name']),
          prefix: asString(name['prefix']),
          suffix: asString(name['suffix'])
        }
      : undefined,
    organization: isRecord(org)
      ? {
          company: asString(org['company']),
          department: asString(org['department']),
          title: asString(org['title'])
        }
      : undefined,
    origin: asString(contact['origin']),
    phones: asRecords(contact['phones']).map((phone) => ({
      phone: asString(phone['phone']),
      type: asString(phone['type']),
      waId: asString(phone['wa_id'])
    })),
    urls: asRecords(contact['urls']).map((url) => ({
      type: asString(url['type']),
      url: asString(url['url'])
    })),
    vcard: asString(contact['vcard'])
  }
}

function parseOrder(order: UnknownRecord): MessageContent | undefined {
  const products = asRecords(order['product_items']).map((item) => ({
    currency: asString(item['currency']),
    price: asNumber(item['item_price']),
    productRetailerId: asString(item['product_retailer_id']),
    quantity: asNumber(item['quantity'])
  }))
  return products.length === 0
    ? undefined
    : {
        catalogId: asString(order['catalog_id']),
        products,
        text: asString(order['text']),
        type: 'order'
      }
}

function parseSystem(system: UnknownRecord): MessageContent {
  return {
    newParentUserId: asString(system['parent_user_id']),
    newPhone: asString(system['wa_id']),
    newUserId: asString(system['user_id']),
    previousParentUserId: asString(system['previous_parent_user_id']),
    previousUserId: asString(system['previous_user_id']),
    systemType: asString(system['type']),
    text: asString(system['body']),
    type: 'system'
  }
}

function parseInteractiveContent(interactive: UnknownRecord): MessageContent | undefined {
  const reply = asRecord(interactive[String(interactive['type'])])
  const id = asString(reply['id'])
  const title = asString(reply['title'])

  switch (interactive['type']) {
    case 'button_reply': {
      return id === undefined ? undefined : { id, title, type: 'buttonReply' }
    }
    case 'list_reply': {
      return id === undefined
        ? undefined
        : { description: asString(reply['description']), id, title, type: 'listReply' }
    }
    case 'nfm_reply': {
      return parseFormReply(reply)
    }
    case 'product': {
      return parseProduct(reply)
    }
    default: {
      return undefined
    }
  }
}

function parseKnownContent(type: string, message: UnknownRecord): MessageContent | undefined {
  const value = asRecord(message[type])

  switch (type) {
    case 'text': {
      const { body } = value
      return typeof body === 'string' ? { text: body, type } : undefined
    }
    case 'image':
    case 'video':
    case 'audio':
    case 'document':
    case 'sticker': {
      return parseMediaContent(type, value)
    }
    case 'interactive': {
      return parseInteractiveContent(value)
    }
    case 'button': {
      const text = asString(value['text'])
      const payload = asString(value['payload']) ?? text
      return payload === undefined ? undefined : { payload, text, type: 'templateButton' }
    }
    case 'reaction': {
      const messageId = asString(value['message_id'])
      return messageId === undefined
        ? undefined
        : { emoji: asString(value['emoji']), messageId, type }
    }
    case 'location': {
      return parseLocation(value)
    }
    case 'contacts': {
      const contacts = asRecords(message['contacts']).map((contact) => parseSharedContact(contact))
      return contacts.length === 0 ? undefined : { contacts, type }
    }
    case 'order': {
      return parseOrder(value)
    }
    case 'system': {
      return isRecord(message['system']) ? parseSystem(value) : undefined
    }
    case 'revoke': {
      const messageId = asString(value['original_message_id'])
      return messageId === undefined ? undefined : { messageId, type }
    }
    case 'unsupported': {
      return {
        errors: parseErrorDetails(message['errors']),
        type,
        unsupportedType: asString(value['type'])
      }
    }
    default: {
      return undefined
    }
  }
}

function parseContent(messageType: string, message: UnknownRecord): MessageContent {
  if (messageType === 'edit') {
    const edit = asRecord(message['edit'])
    const edited = asRecord(edit['message'])
    const messageId = asString(edit['original_message_id'])
    const editedType = asString(edited['type'])
    // An edit cannot contain another one, which also keeps the nesting bounded.
    if (messageId !== undefined && editedType !== undefined && editedType !== 'edit') {
      return { content: parseContent(editedType, edited), messageId, type: 'edit' }
    }
  }
  return parseKnownContent(messageType, message) ?? { messageType, type: 'unknown' }
}

function parseContext(value: unknown): MessageContext | undefined {
  if (!isRecord(value)) {
    return undefined
  }
  const product = value['referred_product']
  return {
    forwarded: value['forwarded'] === true || value['frequently_forwarded'] === true,
    frequentlyForwarded: value['frequently_forwarded'] === true,
    messageId: asString(value['id']),
    referredProduct: isRecord(product)
      ? {
          catalogId: asString(product['catalog_id']),
          productRetailerId: asString(product['product_retailer_id'])
        }
      : undefined
  }
}

function parseReferral(value: unknown): MessageReferral | undefined {
  return isRecord(value)
    ? {
        body: asString(value['body']),
        clickId: asString(value['ctwa_clid']),
        headline: asString(value['headline']),
        sourceId: asString(value['source_id']),
        sourceType: asString(value['source_type']),
        sourceUrl: asString(value['source_url'])
      }
    : undefined
}

function parseMessage(
  raw: UnknownRecord,
  { contacts, onlyContact, ...base }: ChangeContext
): MessageEvent | undefined {
  const messageId = asString(raw['id'])
  const messageType = asString(raw['type'])
  const timestamp = asDate(raw['timestamp'])
  if (messageId === undefined || messageType === undefined || timestamp === undefined) {
    return undefined
  }

  return {
    ...base,
    content: parseContent(messageType, raw),
    context: parseContext(raw['context']),
    from: parseUser(
      { contacts, onlyContact },
      {
        parentUserId: asString(raw['from_parent_user_id']),
        phone: asString(raw['from']),
        userId: asString(raw['from_user_id'])
      }
    ),
    groupId: asString(raw['group_id']),
    messageId,
    raw,
    referral: parseReferral(raw['referral']),
    timestamp,
    type: 'message'
  }
}

function parseRecipient(raw: UnknownRecord, lookup: ContactLookup): StatusEvent['recipient'] {
  const isGroup = raw['recipient_type'] === 'group'
  const user = parseUser(lookup, {
    parentUserId: asString(raw['recipient_parent_user_id']),
    phone: asString(raw[isGroup ? 'recipient_participant_id' : 'recipient_id']),
    userId: asString(raw['recipient_user_id'])
  })
  return isGroup ? { ...user, groupId: asString(raw['recipient_id']) } : user
}

function parseStatus(
  raw: UnknownRecord,
  { contacts, onlyContact, ...base }: ChangeContext
): StatusEvent | undefined {
  const messageId = asString(raw['id'])
  const status = asString(raw['status'])
  const timestamp = asDate(raw['timestamp'])
  if (messageId === undefined || status === undefined || timestamp === undefined) {
    return undefined
  }

  const { conversation, pricing } = raw
  return {
    ...base,
    callbackData: asString(raw['biz_opaque_callback_data']),
    conversation: isRecord(conversation)
      ? {
          category: asString(asRecord(conversation['origin'])['type']),
          expiresAt: asDate(conversation['expiration_timestamp']),
          id: asString(conversation['id'])
        }
      : undefined,
    errors: parseErrorDetails(raw['errors']),
    messageId,
    pricing: isRecord(pricing)
      ? {
          billable: asBoolean(pricing['billable']),
          category: asString(pricing['category']),
          model: asString(pricing['pricing_model']),
          type: asString(pricing['type'])
        }
      : undefined,
    raw,
    recipient: parseRecipient(raw, { contacts, onlyContact }),
    status,
    timestamp,
    type: 'status'
  }
}

function parseUserPreference(
  raw: UnknownRecord,
  { contacts, onlyContact, ...base }: ChangeContext
): UserPreferenceEvent | undefined {
  const preference = asString(raw['value'])
  return preference === undefined
    ? undefined
    : {
        ...base,
        category: asString(raw['category']),
        details: asString(raw['detail']),
        preference,
        raw,
        timestamp: asDate(raw['timestamp']),
        type: 'userPreference',
        user: parseUser(
          { contacts, onlyContact },
          {
            parentUserId: asString(raw['parent_user_id']),
            phone: asString(raw['wa_id']),
            userId: asString(raw['user_id'])
          }
        )
      }
}

function parseChange(
  change: UnknownRecord,
  { businessAccountId, timestamp }: Pick<AccountEventBase, 'businessAccountId' | 'timestamp'>
): WebhookEvent[] {
  const field = asString(change['field']) ?? 'unknown'
  const value = asRecord(change['value'])
  const metadata = asRecord(value['metadata'])
  const phoneNumberId = asString(metadata['phone_number_id'])
  const toUnknown = (raw: UnknownRecord): WebhookEvent => ({
    businessAccountId,
    field,
    raw,
    type: 'unknown'
  })

  if ((field !== 'messages' && field !== 'user_preferences') || phoneNumberId === undefined) {
    return [
      parseAccountEvent(field, { businessAccountId, raw: value, timestamp }) ?? toUnknown(value)
    ]
  }

  const contacts = asRecords(value['contacts'])
  const messages = asRecords(value['messages'])
  const statuses = asRecords(value['statuses'])
  const preferences = asRecords(value['user_preferences'])
  const base = {
    businessAccountId,
    displayPhoneNumber: asString(metadata['display_phone_number']),
    phoneNumberId
  }
  const context: ChangeContext = {
    ...base,
    contacts,
    onlyContact:
      contacts.length === 1 && messages.length + statuses.length + preferences.length === 1
        ? contacts[0]
        : undefined
  }
  const events: WebhookEvent[] = [
    ...messages.map((raw) => parseMessage(raw, context) ?? toUnknown(raw)),
    ...statuses.map((raw) => parseStatus(raw, context) ?? toUnknown(raw)),
    ...preferences.map((raw) => parseUserPreference(raw, context) ?? toUnknown(raw))
  ]

  const errors = parseErrorDetails(value['errors'])
  if (errors.length > 0) {
    events.push({ ...base, errors, raw: value, type: 'error' })
  }

  return events.length === 0 ? [toUnknown(value)] : events
}

/**
 * Converts the body of a webhook into events. One request can contain many, also from different
 * phone numbers, so process all of them. It never throws: what it does not recognize becomes an
 * `unknown` event, and a body that is not from WhatsApp returns an empty list.
 *
 * Verify the signature of the request before using it.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview
 */
function parseWebhook(payload: unknown): WebhookEvent[] {
  if (!isRecord(payload) || payload['object'] !== 'whatsapp_business_account') {
    return []
  }
  return asRecords(payload['entry']).flatMap((entry) =>
    asRecords(entry['changes']).flatMap((change) =>
      parseChange(change, {
        businessAccountId: asString(entry['id']),
        timestamp: asDate(entry['time'])
      })
    )
  )
}

export { parseWebhook }
