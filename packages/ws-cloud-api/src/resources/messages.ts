import { err, ok } from 'neverthrow'

import type { SchemaName } from '@/core/config'
import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type {
  Address,
  CarouselCardPayload,
  ContactCard,
  InteractiveHeader,
  InteractivePayload,
  ListSection,
  MediaSource,
  MessageOptions,
  MessagePayload,
  MessageRequest,
  MessageTarget,
  Recipient,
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

/** The file must be WebP: up to 100 KB, or 500 KB when it is animated. */
type SendStickerInput = MessageTarget & { media: MediaSource }

type SendLocationInput = MessageTarget & {
  /** In decimal degrees. */
  latitude: number
  /** In decimal degrees. */
  longitude: number
  name?: string
  address?: string
}

type RemoveReactionInput = Recipient & {
  /** ID of the message of the user. */
  messageId: string
}

type SendReactionInput = RemoveReactionInput & { emoji: string }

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

interface CarouselCardBase {
  /** Public URL of an image or a video. */
  media: { type: 'image' | 'video'; link: string }
  /** Up to 160 characters and 2 line breaks. */
  text?: string
}

interface CarouselUrlCard extends CarouselCardBase {
  /** Up to 20 characters. */
  buttonText: string
  url: string
  buttons?: never
}

interface CarouselReplyCard extends CarouselCardBase {
  /** All the cards must have the same number of buttons. */
  buttons: ReplyButton[]
  buttonText?: never
  url?: never
}

type SendCarouselInput = MessageTarget & {
  text: string
  /** Between 2 and 10, all with the same kind of button. */
  cards: CarouselUrlCard[] | CarouselReplyCard[]
}

type SendProductCarouselInput = MessageTarget & {
  text: string
  catalogId: string
  /** Your identifiers of the products in the catalog, between 2 and 10. */
  productRetailerIds: string[]
}

type SendProductInput = MessageTarget & {
  catalogId: string
  /** Your identifier of the product in the catalog. */
  productRetailerId: string
  text?: string
  footer?: string
}

type SendProductListInput = MessageTarget & {
  header: string
  text: string
  catalogId: string
  /** Up to 30 products in total. */
  sections: {
    /** Up to 24 characters. */
    title: string
    productRetailerIds: string[]
  }[]
  footer?: string
}

type SendCatalogInput = MessageTarget & {
  text: string
  /** The product whose image is shown. By default, the first one in the catalog. */
  thumbnailProductRetailerId?: string
  footer?: string
}

type RequestLocationInput = MessageTarget & { text: string }

type RequestContactInfoInput = MessageTarget & { text: string }

type RequestAddressInput = MessageTarget & {
  text: string
  /** Country code of the user. Meta only supports `IN`. */
  country: string
  /** Initial values of the form. */
  values?: Address
  /** Addresses that the user can choose instead of writing one. */
  savedAddresses?: { id: string; value: Address }[]
  /** Errors in `values`, to ask for the address again. */
  validationErrors?: Partial<Record<keyof Address, string>>
  header?: InteractiveHeader
  footer?: string
}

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

function toCarouselCard(
  { media, text, ...card }: CarouselUrlCard | CarouselReplyCard,
  index: number
): CarouselCardPayload {
  return {
    action:
      card.buttons === undefined
        ? { name: 'cta_url', parameters: { display_text: card.buttonText, url: card.url } }
        : { buttons: card.buttons.map((reply) => ({ quick_reply: reply, type: 'quick_reply' })) },
    body: toTextObject(text),
    card_index: index,
    header:
      media.type === 'image'
        ? { image: { link: media.link }, type: 'image' }
        : { type: 'video', video: { link: media.link } },
    // Meta uses this type for the cards with quick replies too.
    type: 'cta_url'
  }
}

function toRequest(target: MessageTarget, payload: MessagePayload): MessageRequest {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    ...(target.to === undefined ? { recipient: target.recipient } : { to: target.to }),
    ...(target.replyTo === undefined ? {} : { context: { message_id: target.replyTo } }),
    ...(target.callbackData === undefined ? {} : { biz_opaque_callback_data: target.callbackData }),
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

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/sticker-messages */
  async sendSticker(input: SendStickerInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(input, { sticker: input.media, type: 'sticker' }, options)
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/location-messages */
  async sendLocation(input: SendLocationInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.send(
      input,
      {
        location: {
          address: input.address,
          latitude: String(input.latitude),
          longitude: String(input.longitude),
          name: input.name
        },
        type: 'location'
      },
      options
    )
  }

  /**
   * Reacts to a message of the user from the last 30 days. Webhooks only report it as `sent`.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/reaction-messages
   */
  async sendReaction(
    { messageId, emoji, ...target }: SendReactionInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.send(
      target,
      { reaction: { emoji, message_id: messageId }, type: 'reaction' },
      options
    )
  }

  /**
   * Removes your reaction to a message.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/reaction-messages
   */
  async removeReaction(
    input: RemoveReactionInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.sendReaction({ ...input, emoji: '' }, options)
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
   * Sends cards with an image or a video, and either a URL button or quick replies.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/interactive-media-carousel-messages
   */
  async sendCarousel(input: SendCarouselInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: { cards: input.cards.map((card, index) => toCarouselCard(card, index)) },
        body: { text: input.text },
        type: 'carousel'
      },
      options
    )
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/catalogs/interactive-product-carousel-messages */
  async sendProductCarousel(
    input: SendProductCarouselInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: {
          cards: input.productRetailerIds.map((id, index) => ({
            action: { catalog_id: input.catalogId, product_retailer_id: id },
            card_index: index,
            type: 'product'
          }))
        },
        body: { text: input.text },
        type: 'carousel'
      },
      options
    )
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/catalogs/single-product-messages */
  async sendProduct(input: SendProductInput, options?: RequestOptions): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: { catalog_id: input.catalogId, product_retailer_id: input.productRetailerId },
        body: toTextObject(input.text),
        footer: toTextObject(input.footer),
        type: 'product'
      },
      options
    )
  }

  /**
   * Sends products grouped in sections. Meta leaves out the ones that are not in the catalog.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/catalogs/multi-product-messages
   */
  async sendProductList(
    input: SendProductListInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: {
          catalog_id: input.catalogId,
          sections: input.sections.map(({ title, productRetailerIds }) => ({
            product_items: productRetailerIds.map((id) => ({ product_retailer_id: id })),
            title
          }))
        },
        body: { text: input.text },
        footer: toTextObject(input.footer),
        header: { text: input.header, type: 'text' },
        type: 'product_list'
      },
      options
    )
  }

  /**
   * Sends a button that opens the catalog connected to your account.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/catalogs/catalog-messages
   */
  async sendCatalog(input: SendCatalogInput, options?: RequestOptions): AsyncResult<SentMessage> {
    const thumbnail = input.thumbnailProductRetailerId
    return this.sendInteractive(
      input,
      {
        action: {
          name: 'catalog_message',
          parameters:
            thumbnail === undefined ? undefined : { thumbnail_product_retailer_id: thumbnail }
        },
        body: { text: input.text },
        footer: toTextObject(input.footer),
        type: 'catalog_message'
      },
      options
    )
  }

  /**
   * Asks for the location of the user. The answer is a message with `location` content.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/location-request-messages
   */
  async requestLocation(
    input: RequestLocationInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: { name: 'send_location' },
        body: { text: input.text },
        type: 'location_request_message'
      },
      options
    )
  }

  /**
   * Asks for the phone number of the user, which webhooks can omit. The answer is a message with
   * `contacts` content and the `contact_request` origin.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-scoped-user-ids#requesting-phone-numbers-from-users
   */
  async requestContactInfo(
    input: RequestContactInfoInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: { name: 'request_contact_info' },
        body: { text: input.text },
        type: 'request_contact_info'
      },
      options
    )
  }

  /**
   * Asks for a shipping address. Only for businesses in India and their users in India. The answer
   * is a message with `addressReply` content.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/messages/address-messages
   */
  async requestAddress(
    input: RequestAddressInput,
    options?: RequestOptions
  ): AsyncResult<SentMessage> {
    return this.sendInteractive(
      input,
      {
        action: {
          name: 'address_message',
          parameters: {
            country: input.country,
            saved_addresses: input.savedAddresses,
            validation_errors: input.validationErrors,
            values: input.values
          }
        },
        body: { text: input.text },
        footer: toTextObject(input.footer),
        header: input.header,
        type: 'address_message'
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
  CarouselReplyCard,
  CarouselUrlCard,
  RemoveReactionInput,
  RequestAddressInput,
  RequestContactInfoInput,
  RequestLocationInput,
  SendAudioInput,
  SendAuthTemplateInput,
  SendButtonsInput,
  SendCarouselInput,
  SendCatalogInput,
  SendContactsInput,
  SendCtaUrlInput,
  SendDocumentInput,
  SendFileInput,
  SendFlowInput,
  SendImageInput,
  SendListInput,
  SendLocationInput,
  SendProductCarouselInput,
  SendProductInput,
  SendProductListInput,
  SendReactionInput,
  SendStickerInput,
  SendTemplateInput,
  SendTextInput,
  SendVideoInput
}
