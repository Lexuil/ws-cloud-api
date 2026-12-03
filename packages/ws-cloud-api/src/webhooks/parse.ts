import type { UnknownRecord } from '@/core/guards'

import { classifyError } from '@/core/errors'
import { asBoolean, asNumber, asRecord, asRecords, asString, isRecord } from '@/core/guards'

import type {
  IncomingMedia,
  MessageContent,
  MessageContext,
  MessageEvent,
  MessageReferral,
  StatusEvent,
  WebhookError,
  WebhookEvent,
  WebhookUser
} from './types'

interface ChangeContext {
  businessAccountId?: string
  phoneNumberId: string
  displayPhoneNumber?: string
  contacts: UnknownRecord[]
  /** The contact of the only event in the change. Its IDs can differ from the ones in the event. */
  onlyContact?: UnknownRecord
}

type ContactLookup = Pick<ChangeContext, 'contacts' | 'onlyContact'>

/** Meta sends Unix timestamps in seconds, as strings. */
function parseTimestamp(value: unknown): Date | undefined {
  const seconds = asNumber(value)
  return seconds === undefined ? undefined : new Date(seconds * 1000)
}

function parseErrors(value: unknown): WebhookError[] {
  return asRecords(value).map((error) => {
    const metaCode = asNumber(error['code'])
    const { category, retryable } = classifyError(metaCode)
    return {
      category,
      details: asString(asRecord(error['error_data'])['details']),
      message: asString(error['message']),
      metaCode,
      retryable,
      title: asString(error['title'])
    }
  })
}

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
      const responseJson = asString(reply['response_json'])
      return responseJson === undefined
        ? undefined
        : { data: parseJsonObject(responseJson), responseJson, type: 'flowReply' }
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
    case 'unsupported': {
      return {
        errors: parseErrors(message['errors']),
        type,
        unsupportedType: asString(value['type'])
      }
    }
    default: {
      return undefined
    }
  }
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
  const timestamp = parseTimestamp(raw['timestamp'])
  if (messageId === undefined || messageType === undefined || timestamp === undefined) {
    return undefined
  }

  return {
    ...base,
    content: parseKnownContent(messageType, raw) ?? { messageType, type: 'unknown' },
    context: parseContext(raw['context']),
    from: parseUser(
      { contacts, onlyContact },
      {
        parentUserId: asString(raw['from_parent_user_id']),
        phone: asString(raw['from']),
        userId: asString(raw['from_user_id'])
      }
    ),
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
  const timestamp = parseTimestamp(raw['timestamp'])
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
          expiresAt: parseTimestamp(conversation['expiration_timestamp']),
          id: asString(conversation['id'])
        }
      : undefined,
    errors: parseErrors(raw['errors']),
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

function parseChange(change: UnknownRecord, businessAccountId: string | undefined): WebhookEvent[] {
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

  if (field !== 'messages' || phoneNumberId === undefined) {
    return [toUnknown(value)]
  }

  const contacts = asRecords(value['contacts'])
  const messages = asRecords(value['messages'])
  const statuses = asRecords(value['statuses'])
  const base = {
    businessAccountId,
    displayPhoneNumber: asString(metadata['display_phone_number']),
    phoneNumberId
  }
  const context: ChangeContext = {
    ...base,
    contacts,
    onlyContact:
      contacts.length === 1 && messages.length + statuses.length === 1 ? contacts[0] : undefined
  }
  const events: WebhookEvent[] = [
    ...messages.map((raw) => parseMessage(raw, context) ?? toUnknown(raw)),
    ...statuses.map((raw) => parseStatus(raw, context) ?? toUnknown(raw))
  ]

  const errors = parseErrors(value['errors'])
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
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages
 */
function parseWebhook(payload: unknown): WebhookEvent[] {
  if (!isRecord(payload) || payload['object'] !== 'whatsapp_business_account') {
    return []
  }
  return asRecords(payload['entry']).flatMap((entry) =>
    asRecords(entry['changes']).flatMap((change) => parseChange(change, asString(entry['id'])))
  )
}

export { parseWebhook }
