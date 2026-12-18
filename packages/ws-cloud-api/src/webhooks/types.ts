import type { ErrorDetails } from '@/core/errors'

/** Allows values that Meta can add, and keeps the autocomplete of the known ones. */
type OtherString = string & NonNullable<unknown>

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
type WebhookError = ErrorDetails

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
  /** Such as `calls`. */
  field: string
}

/** A user chose whether to receive your marketing messages. Meta blocks them after a `stop`. */
interface UserPreferenceEvent extends PhoneNumberEventBase {
  type: 'userPreference'
  user: WebhookUser
  preference: 'stop' | 'resume' | OtherString
  /** Always `marketing_messages` for now. */
  category?: string
  details?: string
  timestamp?: Date
}

interface AccountEventBase extends WebhookEventBase {
  /** When Meta sent the event. */
  timestamp?: Date
}

interface TemplateEventBase extends AccountEventBase {
  templateId: string
  name?: string
  language?: string
}

/** The status of a template changed. */
interface TemplateStatusEvent extends TemplateEventBase {
  type: 'templateStatus'
  /** Such as `APPROVED`, `REJECTED`, `PAUSED` or `DISABLED`. */
  status: string
  category?: string
  /** Why it was rejected, such as `INVALID_FORMAT`. It can be `NONE`. */
  reason?: string
  /** What is wrong with the format, and how to fix it. */
  rejection?: { reason?: string; recommendation?: string }
  /** Details of a pause or of its end. `title` is a value such as `FIRST_PAUSE`. */
  pause?: { title?: string; description?: string }
  disabledAt?: Date
}

/** The quality of a template changed. Meta pauses the ones with low quality. */
interface TemplateQualityEvent extends TemplateEventBase {
  type: 'templateQuality'
  quality: 'GREEN' | 'YELLOW' | 'RED' | 'UNKNOWN' | OtherString
  previousQuality?: string
}

/** The category of a template changed, or is going to change. It affects its price. */
interface TemplateCategoryEvent extends TemplateEventBase {
  type: 'templateCategory'
  /** The current category. */
  category: string
  /** Only when it already changed. */
  previousCategory?: string
  /** The category that it is going to have. Only when it did not change yet. */
  nextCategory?: string
  changesAt?: Date
}

/** The status of a Flow changed, or its endpoint has problems. */
interface FlowEvent extends AccountEventBase {
  type: 'flow'
  flowId: string
  /** Such as `FLOW_STATUS_CHANGE`, `ENDPOINT_ERROR_RATE` or `ENDPOINT_AVAILABILITY`. */
  event: string
  message?: string
  status?: string
  previousStatus?: string
  /** Only in the alerts about performance. Their metrics are in `raw`. */
  alertState?: 'ACTIVATED' | 'DEACTIVATED' | OtherString
  /** Only when the version of the Flow is about to expire. */
  warning?: string
}

/** Meta reviewed the display name of a phone number. */
interface PhoneNumberNameEvent extends AccountEventBase {
  type: 'phoneNumberName'
  displayPhoneNumber?: string
  decision: 'APPROVED' | 'DEFERRED' | 'PENDING' | 'REJECTED' | OtherString
  name?: string
  rejectionReason?: string
}

/** The messaging limit or the throughput of a phone number changed. */
interface PhoneNumberQualityEvent extends AccountEventBase {
  type: 'phoneNumberQuality'
  displayPhoneNumber?: string
  /** Such as `THROUGHPUT_UPGRADE`. */
  event: string
  /** Such as `TIER_10K`. */
  limit?: string
  previousLimit?: string
}

/** Someone changed or asked to remove the PIN of a phone number in WhatsApp Manager. */
interface SecurityEvent extends AccountEventBase {
  type: 'security'
  displayPhoneNumber?: string
  /** Such as `PIN_CHANGED` or `PIN_RESET_REQUEST`. */
  event: string
  /** Meta Business Suite user. Only when they asked to remove the PIN. */
  requesterId?: string
}

/** Something changed in the account, such as a restriction or a partner. */
interface AccountUpdateEvent extends AccountEventBase {
  type: 'accountUpdate'
  /** Such as `ACCOUNT_RESTRICTION`, `ACCOUNT_VIOLATION` or `DISABLED_UPDATE`. */
  event: string
  /** Only in the events about one phone number. */
  displayPhoneNumber?: string
  /** What the account cannot do. Only in `ACCOUNT_RESTRICTION`. */
  restrictions: { type?: string; expiresAt?: Date; remediation?: string }[]
  /** Only in `ACCOUNT_VIOLATION`. */
  violationType?: string
  /** Only in `DISABLED_UPDATE`. `state` is a value such as `DISABLE` or `REINSTATE`. */
  ban?: { state?: string; date?: string }
}

/** Meta reviewed the account. */
interface AccountReviewEvent extends AccountEventBase {
  type: 'accountReview'
  decision: 'APPROVED' | 'REJECTED' | 'PENDING' | 'DEFERRED' | OtherString
}

/** A notice about the limits, the official status or the profile of the business. */
interface AccountAlertEvent extends AccountEventBase {
  type: 'accountAlert'
  alertType: string
  severity?: 'CRITICAL' | 'WARNING' | 'INFORMATIONAL' | OtherString
  status?: string
  description?: string
  /** Such as `BUSINESS` or `PHONE_NUMBER`. */
  entityType?: string
  entityId?: string
}

/** The limits of the business changed. */
interface BusinessCapabilityEvent extends AccountEventBase {
  type: 'businessCapability'
  /** Such as `TIER_10K` or `TIER_UNLIMITED`. */
  messagingLimit?: string
  maxPhoneNumbersPerBusiness?: number
  maxPhoneNumbersPerAccount?: number
}

type AccountEvent =
  | TemplateStatusEvent
  | TemplateQualityEvent
  | TemplateCategoryEvent
  | FlowEvent
  | PhoneNumberNameEvent
  | PhoneNumberQualityEvent
  | SecurityEvent
  | AccountUpdateEvent
  | AccountReviewEvent
  | AccountAlertEvent
  | BusinessCapabilityEvent

type WebhookEvent =
  | MessageEvent
  | StatusEvent
  | ErrorEvent
  | UserPreferenceEvent
  | AccountEvent
  | UnknownEvent

export type {
  AccountAlertEvent,
  AccountEvent,
  AccountEventBase,
  AccountReviewEvent,
  AccountUpdateEvent,
  AddressReplyContent,
  BusinessCapabilityEvent,
  ErrorEvent,
  FlowEvent,
  FlowReplyContent,
  IncomingMedia,
  MessageContent,
  MessageContext,
  MessageEvent,
  MessageReferral,
  MessageStatus,
  OrderedProduct,
  PhoneNumberNameEvent,
  PhoneNumberQualityEvent,
  ReceivedContact,
  SecurityEvent,
  StatusEvent,
  TemplateCategoryEvent,
  TemplateQualityEvent,
  TemplateStatusEvent,
  UnknownEvent,
  UserPreferenceEvent,
  WebhookError,
  WebhookEvent,
  WebhookUser
}
