type TemplateCategory = 'AUTHENTICATION' | 'MARKETING' | 'UTILITY'

/** Allows values that Meta can add, and keeps the autocomplete of the known ones. */
type OtherString = string & NonNullable<unknown>

/** Meta adds statuses over time, so other values are possible. */
type TemplateStatus =
  | 'APPROVED'
  | 'PENDING'
  | 'REJECTED'
  | 'PAUSED'
  | 'DISABLED'
  | 'IN_APPEAL'
  | 'PENDING_DELETION'
  | 'ARCHIVED'
  | 'DELETED'
  | 'LIMIT_EXCEEDED'
  | OtherString

interface NamedExample {
  param_name: string
  example: string
}

type TemplateHeader = { type: 'HEADER' } & (
  | {
      format: 'TEXT'
      text: string
      example?: { header_text?: string[]; header_text_named_params?: NamedExample[] }
    }
  | {
      format: 'IMAGE' | 'VIDEO' | 'DOCUMENT'
      /** To create a template, use a handle from the Resumable Upload API. */
      example?: { header_handle: string[] }
    }
  | { format: 'LOCATION' }
  /** The product is chosen when the template is sent. */
  | { format: 'PRODUCT' }
)

interface TemplateBody {
  type: 'BODY'
  /** Meta writes the text itself in authentication templates. */
  text?: string
  /** Positional examples are a list with one list of values. */
  example?: { body_text?: string[][]; body_text_named_params?: NamedExample[] }
  /** Only in authentication templates. */
  add_security_recommendation?: boolean
}

interface TemplateFooter {
  type: 'FOOTER'
  text?: string
  /** Only in authentication templates. */
  code_expiration_minutes?: number
}

type TemplateButton =
  | { type: 'QUICK_REPLY'; text: string }
  | { type: 'URL'; text: string; url: string; example?: string[] }
  | { type: 'PHONE_NUMBER'; text: string; phone_number: string }
  | { type: 'VOICE_CALL'; text: string }
  | { type: 'CATALOG'; text: string }
  | { type: 'MPM'; text: string }
  | { type: 'SPM'; text: string }
  /** Asks for the phone number of the user. Meta writes the text of the button. */
  | { type: 'REQUEST_CONTACT_INFO'; text?: string }
  | { type: 'COPY_CODE'; example: string | string[] }
  | {
      type: 'FLOW'
      text: string
      flow_id?: string
      flow_name?: string
      flow_json?: string
      flow_action?: 'navigate' | 'data_exchange'
      navigate_screen?: string
    }
  | { type: 'OTP'; otp_type: 'COPY_CODE'; text?: string }
  | {
      type: 'OTP'
      otp_type: 'ONE_TAP' | 'ZERO_TAP'
      text?: string
      autofill_text?: string
      supported_apps?: { package_name: string; signature_hash: string }[]
      zero_tap_terms_accepted?: boolean
    }

interface TemplateButtons {
  type: 'BUTTONS'
  buttons: TemplateButton[]
}

interface TemplateLimitedTimeOffer {
  type: 'LIMITED_TIME_OFFER'
  limited_time_offer: { text: string; has_expiration?: boolean }
}

interface TemplateCarousel {
  type: 'CAROUSEL'
  cards: { components: (TemplateHeader | TemplateBody | TemplateButtons)[] }[]
}

/** A part of a template, in the format that Meta uses. */
type TemplateComponent =
  | TemplateHeader
  | TemplateBody
  | TemplateFooter
  | TemplateButtons
  | TemplateLimitedTimeOffer
  | TemplateCarousel

type TemplateParameterFormat = 'NAMED' | 'POSITIONAL'

interface Template {
  id: string
  name: string
  language: string
  category: TemplateCategory
  status: TemplateStatus
  components: TemplateComponent[]
  parameter_format?: TemplateParameterFormat
  sub_category?: string
  previous_category?: string
  correct_category?: string
  rejected_reason?:
    | 'ABUSIVE_CONTENT'
    | 'CATEGORY_NOT_AVAILABLE'
    | 'INCORRECT_CATEGORY'
    | 'INVALID_FORMAT'
    | 'NONE'
    | 'PROMOTIONAL'
    | 'SCAM'
    | 'TAG_CONTENT_MISMATCH'
    | OtherString
  quality_score?: {
    score: 'GREEN' | 'YELLOW' | 'RED' | 'UNKNOWN' | OtherString
    reasons?: string[]
    /** Unix timestamp in seconds. */
    date?: number
  }
  health_status?: { can_send_message?: string }
  /** Unix timestamp in seconds. */
  last_updated_time?: number
  source?: string
  message_send_ttl_seconds?: number
  library_template_name?: string
  cta_url_link_tracking_opted_out?: boolean
}

type TemplateField = keyof Template

interface CreateTemplateRequest {
  /** Lowercase letters, numbers and underscores. */
  name: string
  /** Such as `es` or `en_US`. */
  language: string
  category: TemplateCategory
  components: TemplateComponent[]
  parameter_format?: TemplateParameterFormat
  message_send_ttl_seconds?: number
}

/** Changes to a template. The components replace all the existing ones. */
type EditTemplateRequest = Partial<Omit<CreateTemplateRequest, 'name' | 'language'>> & {
  /** Stop counting the clicks on the buttons. Meta also needs the current `category`. */
  cta_url_link_tracking_opted_out?: boolean
}

type CreatedTemplate = Pick<Template, 'id' | 'status' | 'category'>

/**
 * A template written by Meta. Its fixed content cannot be edited, but its parameters can.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-library
 */
interface LibraryTemplate {
  id: string
  name: string
  language: string
  category: TemplateCategory | OtherString
  topic?: string
  usecase?: string
  industry?: string[]
  header?: string
  /** With placeholders such as `{{1}}`. */
  body?: string
  /** Examples of the placeholders of the body. */
  body_params?: string[]
  /** Such as `TEXT`, `AMOUNT`, `DATE` or `PHONE NUMBER`. */
  body_param_types?: string[]
  buttons?: { type: string; text?: string; url?: string; phone_number?: string }[]
}

/** The details of the business that a template of the library needs. */
interface LibraryButtonInput {
  type:
    | 'QUICK_REPLY'
    | 'URL'
    | 'PHONE_NUMBER'
    | 'OTP'
    | 'MPM'
    | 'CATALOG'
    | 'FLOW'
    | 'VOICE_CALL'
    | 'APP'
    | OtherString
  phone_number?: string
  /** `base_url` can end with the placeholder `{{1}}`. */
  url?: { base_url: string; url_suffix_example?: string }
  otp_type?: 'COPY_CODE' | 'ONE_TAP' | 'ZERO_TAP' | OtherString
  zero_tap_terms_accepted?: boolean
  supported_apps?: { package_name: string; signature_hash: string }[]
}

/** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-library */
interface CreateLibraryTemplateRequest {
  /** Lowercase letters, numbers and underscores. */
  name: string
  language: string
  category: TemplateCategory
  /** The exact `name` of the template in the library. */
  library_template_name: string
  /** Required when the template of the library has buttons. */
  library_template_button_inputs?: LibraryButtonInput[]
  /** Optional parts of authentication templates. */
  library_template_body_inputs?: {
    add_contact_number?: boolean
    add_learn_more_link?: boolean
    add_security_recommendation?: boolean
    add_track_package_link?: boolean
    code_expiration_minutes?: number
  }
}

export type {
  CreatedTemplate,
  CreateLibraryTemplateRequest,
  LibraryButtonInput,
  LibraryTemplate,
  CreateTemplateRequest,
  EditTemplateRequest,
  NamedExample,
  Template,
  TemplateBody,
  TemplateButton,
  TemplateButtons,
  TemplateCarousel,
  TemplateCategory,
  TemplateComponent,
  TemplateField,
  TemplateFooter,
  TemplateHeader,
  TemplateLimitedTimeOffer,
  TemplateParameterFormat,
  TemplateStatus
}
