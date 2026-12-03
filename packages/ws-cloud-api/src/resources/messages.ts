import { err, ok } from 'neverthrow'

import type { SchemaName } from '@/core/config'
import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type {
  ContactCard,
  InteractiveHeader,
  InteractivePayload,
  ListSection,
  MediaSource,
  MessageOptions,
  MessagePayload,
  MessageRequest,
  MessageTarget,
  ReplyButton,
  SentMessage,
  TemplateMessageComponent,
  TextHeader
} from '@/types/messages'

import { asRecords, asString } from '@/core/guards'

import type { MediaResource } from './media'

type SendTextInput = MessageTarget & {
  text: string
  /** Show a preview of the first link in the text. */
  previewUrl?: boolean
}

type SendImageInput = MessageTarget & { media: MediaSource; caption?: string }

type SendVideoInput = MessageTarget & { media: MediaSource; caption?: string }

type SendAudioInput = MessageTarget & {
  media: MediaSource
  /** Send it as a voice message. The file must be OGG with the Opus codec. */
  voice?: boolean
}

type SendDocumentInput = MessageTarget & {
  media: MediaSource
  caption?: string
  /** Name that the user sees. Its extension decides the icon. */
  filename?: string
}

type SendFileInput = MessageTarget & {
  /** The MIME type decides the kind of message. */
  file: Blob
  /** Ignored in audio messages, which cannot have one. */
  caption?: string
  filename?: string
}

type SendContactsInput = MessageTarget & { contacts: ContactCard[] }

type SendButtonsInput = MessageTarget & {
  text: string
  /** Up to 3. */
  buttons: ReplyButton[]
  header?: InteractiveHeader
  footer?: string
}

type SendListInput = MessageTarget & {
  text: string
  /** Text of the button that opens the list. */
  buttonText: string
  /** Up to 10 rows in total. */
  sections: ListSection[]
  header?: string
  footer?: string
}

type SendCtaUrlInput = MessageTarget & {
  text: string
  buttonText: string
  url: string
  header?: InteractiveHeader
  footer?: string
}

type SendFlowInput = MessageTarget &
  ({ flowId: string; flowName?: never } | { flowName: string; flowId?: never }) & {
    text: string
    buttonText: string
    /** Your identifier for this session. It comes back in the reply. */
    flowToken?: string
    /** Use `draft` to test a flow before publishing it. */
    mode?: 'draft' | 'published'
    header?: InteractiveHeader
    footer?: string
  } & (
    | { action?: 'navigate'; screen?: string; data?: Record<string, unknown> }
    | { action: 'data_exchange'; screen?: never; data?: never }
  )

type SendTemplateInput = MessageTarget & {
  name: string
  /** Such as `es` or `en_US`. */
  language: string
  components?: TemplateMessageComponent[]
}

/** Authentication templates can only be sent to phone numbers. */
interface SendAuthTemplateInput extends MessageOptions {
  to: string
  name: string
  language: string
  code: string
}

function toTextObject(text: string | undefined): { text: string } | undefined {
  return text === undefined ? undefined : { text }
}

function toTextHeader(text: string | undefined): TextHeader | undefined {
  return text === undefined ? undefined : { text, type: 'text' }
}

function toRequest(target: MessageTarget, payload: MessagePayload): MessageRequest {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    ...(target.to === undefined ? { recipient: target.recipient } : { to: target.to }),
    ...(target.replyTo === undefined ? {} : { context: { message_id: target.replyTo } }),
    ...payload
  }
}

function getSchemaName(payload: MessagePayload): SchemaName {
  return payload.type === 'interactive'
    ? `messages.interactive.${payload.interactive.type}`
    : `messages.${payload.type}`
}

function toFilePayload(
  { file, caption, filename }: SendFileInput,
  mediaId: string
): MessagePayload {
  switch (file.type.split('/')[0]) {
    case 'image': {
      return { image: { caption, id: mediaId }, type: 'image' }
    }
    case 'video': {
      return { type: 'video', video: { caption, id: mediaId } }
    }
    case 'audio': {
      return { audio: { id: mediaId }, type: 'audio' }
    }
    default: {
      return {
        document: {
          caption,
          filename: filename ?? (file instanceof File ? file.name : undefined),
          id: mediaId
        },
        type: 'document'
      }
    }
  }
}

/** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/send-messages */
class MessagesResource {
  private readonly http: HttpClient
  private readonly media: MediaResource

  constructor(http: HttpClient, media: MediaResource) {
    this.http = http
    this.media = media
  }

  /** Sends a message in the format that Meta uses. The other methods are shortcuts for this one. */
  async send(
    target: MessageTarget,
    payload: MessagePayload,
    options: RequestOptions = {}
  ): AsyncResult<SentMessage> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }

    const body = toRequest(target, payload)
    const valid = await this.http.validate(getSchemaName(payload), body)
    if (valid.isErr()) {
      return err(valid.error)
    }

    const result = await this.http.json<{ contacts?: unknown; messages?: unknown }>({
      ...options,
      body,
      method: 'POST',
      path: `/${phoneNumberId.value}/messages`
    })

    return result.andThen(({ data, status }) => {
      const message = asRecords(data.messages).at(0)
      const contact = asRecords(data.contacts).at(0)
      const messageId = asString(message?.['id'])
      return messageId === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the message ID',
            status
          })
        : ok({
            messageId,
            messageStatus: asString(message?.['message_status']),
            userId: asString(contact?.['user_id']),
            waId: asString(contact?.['wa_id'])
          })
    })
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/text-messages */
  async sendText(input: SendTextInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(
      input,
      { text: { body: input.text, preview_url: input.previewUrl }, type: 'text' },
      options
    )
  }

  async sendImage(input: SendImageInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(
      input,
      { image: { ...input.media, caption: input.caption }, type: 'image' },
      options
    )
  }

  async sendVideo(input: SendVideoInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(
      input,
      { type: 'video', video: { ...input.media, caption: input.caption } },
      options
    )
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/audio-messages */
  async sendAudio(input: SendAudioInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(
      input,
      { audio: { ...input.media, voice: input.voice }, type: 'audio' },
      options
    )
  }

  async sendDocument(input: SendDocumentInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(
      input,
      {
        document: { ...input.media, caption: input.caption, filename: input.filename },
        type: 'document'
      },
      options
    )
  }

  /**
   * Uploads a file and sends it as an image, video, audio or document. To send the same file to
   * many users, upload it once with `media.upload` and reuse its ID.
   */
  async sendFile(input: SendFileInput, options?: RequestOptions): AsyncResult<SentMessage> {
    const uploaded = await this.media.upload(
      { file: input.file, filename: input.filename },
      options
    )
    if (uploaded.isErr()) {
      return err(uploaded.error)
    }
    return this.send(input, toFilePayload(input, uploaded.value.mediaId), options)
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/contacts-messages */
  async sendContacts(input: SendContactsInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(input, { contacts: input.contacts, type: 'contacts' }, options)
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-reply-buttons-messages */
  async sendButtons(input: SendButtonsInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: { buttons: input.buttons.map((reply) => ({ reply, type: 'reply' })) },
        body: { text: input.text },
        footer: toTextObject(input.footer),
        header: input.header,
        type: 'button'
      },
      options
    )
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-list-messages */
  async sendList(input: SendListInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: { button: input.buttonText, sections: input.sections },
        body: { text: input.text },
        footer: toTextObject(input.footer),
        header: toTextHeader(input.header),
        type: 'list'
      },
      options
    )
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-cta-url-messages */
  async sendCtaUrl(input: SendCtaUrlInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: { name: 'cta_url', parameters: { display_text: input.buttonText, url: input.url } },
        body: { text: input.text },
        footer: toTextObject(input.footer),
        header: input.header,
        type: 'cta_url'
      },
      options
    )
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/sendingaflow */
  async sendFlow(input: SendFlowInput, options?: RequestOptions): AsyncResult<SentMessage> {
    const hasPayload = input.screen !== undefined || input.data !== undefined
    return this.sendInteractive(
      input,
      {
        action: {
          name: 'flow',
          parameters: {
            flow_action: input.action,
            flow_action_payload: hasPayload
              ? { data: input.data, screen: input.screen }
              : undefined,
            flow_cta: input.buttonText,
            flow_id: input.flowId,
            flow_message_version: '3',
            flow_name: input.flowName,
            flow_token: input.flowToken,
            mode: input.mode
          }
        },
        body: { text: input.text },
        footer: toTextObject(input.footer),
        header: input.header,
        type: 'flow'
      },
      options
    )
  }

  /**
   * Sends an approved template. It is the only kind of message allowed outside the 24-hour
   * customer service window.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/overview
   */
  async sendTemplate(input: SendTemplateInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(
      input,
      {
        template: {
          components: input.components,
          language: { code: input.language },
          name: input.name
        },
        type: 'template'
      },
      options
    )
  }

  /**
   * Sends a one-time code with an authentication template.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/authentication-templates/copy-code-button-authentication-templates
   */
  async sendAuthTemplate(
    { code, ...input }: SendAuthTemplateInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.sendTemplate(
      {
        ...input,
        components: [
          { parameters: [{ text: code, type: 'text' }], type: 'body' },
          {
            index: '0',
            parameters: [{ text: code, type: 'text' }],
            sub_type: 'url',
            type: 'button'
          }
        ]
      },
      options
    )
  }

  /**
   * Shows the blue check marks on a received message and the ones before it.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/mark-message-as-read
   */
  async markAsRead(messageId: string, options?: RequestOptions): AsyncResult<void> {
    return this.updateReceived({ message_id: messageId }, options)
  }

  /**
   * Shows that you are typing for up to 25 seconds, or until you reply. It also marks the message
   * as read.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/typing-indicators
   */
  async sendTypingIndicator(messageId: string, options?: RequestOptions): AsyncResult<void> {
    return this.updateReceived(
      { message_id: messageId, typing_indicator: { type: 'text' } },
      options
    )
  }

  private async sendInteractive(
    target: MessageTarget,
    interactive: InteractivePayload,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.send(target, { interactive, type: 'interactive' }, options)
  }

  private async updateReceived(
    fields: { message_id: string; typing_indicator?: { type: 'text' } },
    options: RequestOptions = {}
  ): AsyncResult<void> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json({
      ...options,
      body: { messaging_product: 'whatsapp', status: 'read', ...fields },
      method: 'POST',
      path: `/${phoneNumberId.value}/messages`
    })
    return result.map(() => undefined)
  }
}

export { MessagesResource }
export type {
  SendAudioInput,
  SendAuthTemplateInput,
  SendButtonsInput,
  SendContactsInput,
  SendCtaUrlInput,
  SendDocumentInput,
  SendFileInput,
  SendFlowInput,
  SendImageInput,
  SendListInput,
  SendTemplateInput,
  SendTextInput,
  SendVideoInput
}
