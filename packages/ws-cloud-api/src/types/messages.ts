/** A user, by phone number or by business-scoped user ID (BSUID). */
type Recipient =
  | {
      /** Phone number with country code, such as `573001234567`. */
      to: string
      recipient?: never
    }
  | {
      /** BSUID received in a webhook, such as `US.13491208655302741918`. */
      recipient: string
      to?: never
    }

interface MessageOptions {
  /** ID of a previous message in the conversation to reply to. */
  replyTo?: string
  /**
   * Your own data, up to 512 characters. It comes back as `callbackData` in the status webhooks of
   * the message. Do not put personal data in it.
   */
  callbackData?: string
}

type MessageTarget = Recipient & MessageOptions

/** A file uploaded to Meta, or a public URL that Meta downloads. */
type MediaSource = { id: string; link?: never } | { link: string; id?: never }

interface TextBody {
  text: string
}

type TextHeader = { type: 'text'; text: string }

type InteractiveHeader =
  | TextHeader
  | { type: 'image'; image: MediaSource }
  | { type: 'video'; video: MediaSource }
  | { type: 'document'; document: MediaSource & { filename?: string } }

interface ReplyButton {
  /** Returned in the webhook when the user taps the button. Up to 256 characters. */
  id: string
  /** Up to 20 characters. */
  title: string
}

interface ListRow {
  /** Returned in the webhook when the user picks the row. Up to 200 characters. */
  id: string
  /** Up to 24 characters. */
  title: string
  /** Up to 72 characters. */
  description?: string
}

interface ListSection {
  /** Up to 24 characters. */
  title: string
  rows: ListRow[]
}

interface ProductSection {
  /** Up to 24 characters. */
  title: string
  product_items: { product_retailer_id: string }[]
}

/** Fields of an address in India, the only country that Meta supports. */
interface Address {
  name?: string
  phone_number?: string
  /** Up to 6 characters. */
  in_pin_code?: string
  house_number?: string
  floor_number?: string
  tower_number?: string
  building_name?: string
  address?: string
  landmark_area?: string
  city?: string
  state?: string
}

type CarouselCardHeader =
  | { type: 'image'; image: { link: string } }
  | { type: 'video'; video: { link: string } }

type CarouselCardPayload = { card_index: number } & (
  | {
      type: 'cta_url'
      header: CarouselCardHeader
      body?: TextBody
      action:
        | { name: 'cta_url'; parameters: { display_text: string; url: string } }
        | { buttons: { type: 'quick_reply'; quick_reply: ReplyButton }[] }
    }
  | { type: 'product'; action: { product_retailer_id: string; catalog_id: string } }
)

interface ContactCard {
  name: {
    formatted_name: string
    first_name?: string
    last_name?: string
    middle_name?: string
    suffix?: string
    prefix?: string
  }
  addresses?: {
    street?: string
    city?: string
    state?: string
    zip?: string
    country?: string
    country_code?: string
    type?: string
  }[]
  /** `YYYY-MM-DD` */
  birthday?: string
  emails?: { email: string; type?: string }[]
  org?: { company?: string; department?: string; title?: string }
  phones?: { phone: string; type?: string; wa_id?: string }[]
  urls?: { url: string; type?: string }[]
}

type TemplateParameter =
  | { type: 'text'; text: string; parameter_name?: string }
  | {
      type: 'currency'
      currency: { fallback_value: string; code: string; amount_1000: number }
      parameter_name?: string
    }
  | { type: 'date_time'; date_time: { fallback_value: string }; parameter_name?: string }

type TemplateHeaderParameter =
  | TemplateParameter
  | { type: 'image'; image: MediaSource }
  | { type: 'video'; video: MediaSource }
  | { type: 'document'; document: MediaSource & { filename?: string } }
  | {
      type: 'location'
      location: { latitude: string; longitude: string; name: string; address: string }
    }
  | { type: 'product'; product: { product_retailer_id: string; catalog_id: string } }

type TemplateButtonComponent = {
  type: 'button'
  /** Position of the button in the template, starting at 0. */
  index: string | number
} & (
  | { sub_type: 'url'; parameters: { type: 'text'; text: string; parameter_name?: string }[] }
  | { sub_type: 'quick_reply'; parameters: { type: 'payload'; payload: string }[] }
  | { sub_type: 'copy_code'; parameters: { type: 'coupon_code'; coupon_code: string }[] }
  | {
      sub_type: 'flow'
      parameters: {
        type: 'action'
        action: { flow_token?: string; flow_action_data?: Record<string, unknown> }
      }[]
    }
  | {
      sub_type: 'catalog'
      parameters: { type: 'action'; action: { thumbnail_product_retailer_id?: string } }[]
    }
  | {
      sub_type: 'mpm'
      parameters: {
        type: 'action'
        /** Up to 10 sections and 30 products in total. */
        action: { thumbnail_product_retailer_id: string; sections: ProductSection[] }
      }[]
    }
)

type TemplateCardComponent =
  | { type: 'header'; parameters: TemplateHeaderParameter[] }
  | { type: 'body'; parameters: TemplateParameter[] }
  | TemplateButtonComponent

/** Values for the variables of a template, in the format that Meta uses. */
type TemplateMessageComponent =
  | TemplateCardComponent
  | {
      type: 'limited_time_offer'
      parameters: {
        type: 'limited_time_offer'
        /** Unix timestamp in milliseconds. */
        limited_time_offer: { expiration_time_ms: number }
      }[]
    }
  | {
      type: 'carousel'
      /** `card_index` starts at 0. */
      cards: { card_index: number; components: TemplateCardComponent[] }[]
    }

type InteractivePayload =
  | {
      type: 'button'
      header?: InteractiveHeader
      body: TextBody
      footer?: TextBody
      action: { buttons: { type: 'reply'; reply: ReplyButton }[] }
    }
  | {
      type: 'list'
      header?: TextHeader
      body: TextBody
      footer?: TextBody
      action: { button: string; sections: ListSection[] }
    }
  | {
      type: 'cta_url'
      header?: InteractiveHeader
      body: TextBody
      footer?: TextBody
      action: { name: 'cta_url'; parameters: { display_text: string; url: string } }
    }
  | {
      type: 'flow'
      header?: InteractiveHeader
      body: TextBody
      footer?: TextBody
      action: {
        name: 'flow'
        parameters: {
          flow_message_version: '3'
          flow_id?: string
          flow_name?: string
          flow_cta: string
          flow_token?: string
          mode?: 'draft' | 'published'
          flow_action?: 'navigate' | 'data_exchange'
          flow_action_payload?: { screen?: string; data?: Record<string, unknown> }
        }
      }
    }
  | { type: 'carousel'; body: TextBody; action: { cards: CarouselCardPayload[] } }
  | {
      type: 'product'
      body?: TextBody
      footer?: TextBody
      action: { catalog_id: string; product_retailer_id: string }
    }
  | {
      type: 'product_list'
      header: TextHeader
      body: TextBody
      footer?: TextBody
      action: { catalog_id: string; sections: ProductSection[] }
    }
  | {
      type: 'catalog_message'
      body: TextBody
      footer?: TextBody
      action: { name: 'catalog_message'; parameters?: { thumbnail_product_retailer_id: string } }
    }
  | { type: 'location_request_message'; body: TextBody; action: { name: 'send_location' } }
  | { type: 'request_contact_info'; body: TextBody; action: { name: 'request_contact_info' } }
  | {
      type: 'address_message'
      header?: InteractiveHeader
      body: TextBody
      footer?: TextBody
      action: {
        name: 'address_message'
        parameters: {
          country: string
          values?: Address
          saved_addresses?: { id: string; value: Address }[]
          validation_errors?: Partial<Record<keyof Address, string>>
        }
      }
    }

/** Content of a message, in the format that Meta uses. */
type MessagePayload =
  | { type: 'text'; text: { body: string; preview_url?: boolean } }
  | { type: 'image'; image: MediaSource & { caption?: string } }
  | { type: 'video'; video: MediaSource & { caption?: string } }
  | { type: 'audio'; audio: MediaSource & { voice?: boolean } }
  | { type: 'document'; document: MediaSource & { caption?: string; filename?: string } }
  | { type: 'sticker'; sticker: MediaSource }
  | {
      type: 'location'
      location: { latitude: string; longitude: string; name?: string; address?: string }
    }
  /** An empty `emoji` removes the reaction. */
  | { type: 'reaction'; reaction: { message_id: string; emoji: string } }
  | { type: 'contacts'; contacts: ContactCard[] }
  | { type: 'interactive'; interactive: InteractivePayload }
  | {
      type: 'template'
      template: {
        name: string
        language: { code: string }
        components?: TemplateMessageComponent[]
      }
    }

/** The complete body sent to Meta. Schemas receive this object. */
type MessageRequest = MessagePayload & {
  messaging_product: 'whatsapp'
  recipient_type: 'individual'
  to?: string
  recipient?: string
  context?: { message_id: string }
  biz_opaque_callback_data?: string
}

/** Meta accepted the message. Webhooks report whether it was delivered. */
interface SentMessage {
  /** Use it to match the status webhooks. */
  messageId: string
  /** The WhatsApp ID of the phone number, which can differ from the number in `to`. */
  waId?: string
  /** BSUID of the user. Only present when the message was sent to a BSUID. */
  userId?: string
  /** Only in templates: `accepted`, `held_for_quality_assessment` or `paused`. */
  messageStatus?: string
}

export type {
  Address,
  CarouselCardPayload,
  ContactCard,
  InteractiveHeader,
  InteractivePayload,
  ListRow,
  ListSection,
  MediaSource,
  MessageOptions,
  MessagePayload,
  MessageRequest,
  MessageTarget,
  ProductSection,
  Recipient,
  ReplyButton,
  SentMessage,
  TemplateButtonComponent,
  TemplateCardComponent,
  TemplateHeaderParameter,
  TemplateMessageComponent,
  TemplateParameter,
  TextHeader
}
