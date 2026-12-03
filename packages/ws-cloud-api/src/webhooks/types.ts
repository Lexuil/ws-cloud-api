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
  ErrorEvent,
  FlowReplyContent,
  IncomingMedia,
  MessageContent,
  MessageContext,
  MessageEvent,
  MessageReferral,
  MessageStatus,
  StatusEvent,
  UnknownEvent,
  WebhookError,
  WebhookEvent,
  WebhookUser
}
