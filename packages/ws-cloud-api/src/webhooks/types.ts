import type { ErrorCategory } from '@/core/errors'

/** A user in a webhook. Meta can omit the phone number, so prefer `userId` as the identifier. */
interface WebhookUser {
  /** Phone number with country code and no `+`. */
  phone?: string
  /** Business-scoped user ID (BSUID). */
  userId?: string
  parentUserId?: string
  /** Name in the WhatsApp profile. */
  name?: string
  username?: string
}

/** An error reported by Meta in a webhook. */
interface WebhookError {
  metaCode?: number
  title?: string
  message?: string
  details?: string
  category: ErrorCategory
  retryable: boolean
}

interface IncomingMedia {
  /** Download it with `client.media.download(mediaId)` within 7 days. */
  mediaId: string
  mimeType?: string
  sha256?: string
}

interface FlowReplyContent {
  type: 'flowReply'
  /** Answers of the user. Missing when Meta did not send a JSON object. */
  data?: Record<string, unknown>
  /** The answers as Meta sent them. */
  responseJson: string
}

interface AddressReplyContent {
  type: 'addressReply'
  /** The address, with the same fields as `requestAddress`. Missing when Meta did not send JSON. */
  values?: Record<string, unknown>
  /** Set when the user chose one of the `savedAddresses`. */
  savedAddressId?: string
  /** The answer as Meta sent it. */
  responseJson: string
}

interface ReceivedContact {
  /**
   * `contact_request` when the user answered a request for their phone number, and `other` when
   * they shared a contact, which can be another person.
   */
  origin?: string
  /** Missing in the answers to a request. */
  name?: {
    formatted?: string
    first?: string
    middle?: string
    last?: string
    prefix?: string
    suffix?: string
  }
  phones: {
    phone?: string
    /** Set when the number has WhatsApp. */
    waId?: string
    type?: string
  }[]
  emails: { email?: string; type?: string }[]
  addresses: {
    street?: string
    city?: string
    state?: string
    zip?: string
    country?: string
    countryCode?: string
    type?: string
  }[]
  urls: { url?: string; type?: string }[]
  organization?: { company?: string; department?: string; title?: string }
  birthday?: string
  vcard?: string
}

interface OrderedProduct {
  /** Your identifier of the product in the catalog. */
  productRetailerId?: string
  quantity?: number
  /** Price of one unit. Check it against your own prices before charging. */
  price?: number
  currency?: string
}

type MessageContent =
  | { type: 'text'; text: string }
  | (IncomingMedia & { type: 'image'; caption?: string })
  | (IncomingMedia & { type: 'video'; caption?: string })
  | (IncomingMedia & {
      type: 'audio'
      /** Whether it was recorded in WhatsApp as a voice message. */
      voice: boolean
    })
  | (IncomingMedia & { type: 'document'; caption?: string; filename?: string })
  | (IncomingMedia & { type: 'sticker'; animated: boolean })
  | {
      type: 'location'
      latitude: number
      longitude: number
      name?: string
      address?: string
      url?: string
    }
  | { type: 'contacts'; contacts: ReceivedContact[] }
  /** The user sent their shopping cart. */
  | { type: 'order'; catalogId?: string; text?: string; products: OrderedProduct[] }
  /** The user sent a product of your catalog. */
  | {
      type: 'product'
      productRetailerId: string
      title?: string
      description?: string
      price?: number
      /** Only when the product is on sale. */
      salePrice?: number
      currency?: string
      url?: string
    }
  | { type: 'buttonReply'; id: string; title?: string }
  | { type: 'listReply'; id: string; title?: string; description?: string }
  /** The user tapped a quick reply button of a template. */
  | { type: 'templateButton'; payload: string; text?: string }
  | {
      type: 'reaction'
      messageId: string
      /** Missing when the user removed the reaction. */
      emoji?: string
    }
  | FlowReplyContent
  | AddressReplyContent
  /**
   * The phone number or the BSUID of the user changed. `from` has the previous phone number, when
   * there is one.
   */
  | {
      type: 'system'
      /** `user_changed_number` or `user_changed_user_id`. */
      systemType?: string
      /** Description written by Meta. */
      text?: string
      /** New WhatsApp ID of the user. Missing in `user_changed_user_id`. */
      newPhone?: string
      newUserId?: string
      newParentUserId?: string
      previousUserId?: string
      previousParentUserId?: string
    }
  /** The user edited a message. Only for numbers that also use the WhatsApp Business app. */
  | {
      type: 'edit'
      /** The message that was edited. */
      messageId: string
      /** The message after the change. */
      content: MessageContent
    }
  /** The user deleted a message. Only for numbers that also use the WhatsApp Business app. */
  | { type: 'revoke'; messageId: string }
  /** WhatsApp does not give this kind of message to businesses. */
  | { type: 'unsupported'; unsupportedType?: string; errors: WebhookError[] }
  /** The library does not cover this kind of message yet. Read it from `raw`. */
  | { type: 'unknown'; messageType: string }

interface MessageContext {
  /** The message that the user is replying to. */
  messageId?: string
  forwarded: boolean
  /** Forwarded more than 5 times. */
  frequentlyForwarded: boolean
  referredProduct?: { catalogId?: string; productRetailerId?: string }
}

/** The ad that brought the user to the conversation. */
interface MessageReferral {
  sourceUrl?: string
  sourceId?: string
  sourceType?: string
  headline?: string
  body?: string
  clickId?: string
}

interface WebhookEventBase {
  /** WhatsApp Business Account ID. */
  businessAccountId?: string
  /** The part of the payload that produced this event. */
  raw: Record<string, unknown>
}

interface PhoneNumberEventBase extends WebhookEventBase {
  /** Business phone number that the event belongs to. */
  phoneNumberId: string
  displayPhoneNumber?: string
}

interface MessageEvent extends PhoneNumberEventBase {
  type: 'message'
  /** Meta can deliver the same message more than once. Use this ID to ignore duplicates. */
  messageId: string
  timestamp: Date
  from: WebhookUser
  /** Set when the message was sent to a group. */
  groupId?: string
  content: MessageContent
  context?: MessageContext
  referral?: MessageReferral
}

/** `played` is for voice messages. Meta can add other values. */
type MessageStatus =
  | 'sent'
  | 'delivered'
  | 'read'
  | 'played'
  | 'failed'
  | (string & NonNullable<unknown>)

interface StatusEvent extends PhoneNumberEventBase {
  type: 'status'
  /** The `messageId` returned when the message was sent. */
  messageId: string
  status: MessageStatus
  timestamp: Date
  recipient: WebhookUser & { groupId?: string }
  /** Why the message failed. Empty in the other statuses. */
  errors: WebhookError[]
  pricing?: { billable?: boolean; model?: string; type?: string; category?: string }
  /** Only for conversations started from a free entry point. */
  conversation?: { id?: string; expiresAt?: Date; category?: string }
  /** The `biz_opaque_callback_data` of the message. */
  callbackData?: string
}

/** A problem that is not related to a specific message. */
interface ErrorEvent extends PhoneNumberEventBase {
  type: 'error'
  errors: WebhookError[]
}

/** The library does not cover this webhook field yet, or the content is not the expected one. */
interface UnknownEvent extends WebhookEventBase {
  type: 'unknown'
  /** Such as `message_template_status_update`. */
  field: string
}

type WebhookEvent = MessageEvent | StatusEvent | ErrorEvent | UnknownEvent

export type {
  AddressReplyContent,
  ErrorEvent,
  FlowReplyContent,
  IncomingMedia,
  MessageContent,
  MessageContext,
  MessageEvent,
  MessageReferral,
  MessageStatus,
  OrderedProduct,
  ReceivedContact,
  StatusEvent,
  UnknownEvent,
  WebhookError,
  WebhookEvent,
  WebhookUser
}
