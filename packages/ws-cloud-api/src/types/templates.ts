type TemplateCategory = 'AUTHENTICATION' | 'MARKETING' | 'UTILITY'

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
  | (string & NonNullable<unknown>)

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

/** A part of a template, in the format that Meta uses. */
type TemplateComponent = TemplateHeader | TemplateBody | TemplateFooter | TemplateButtons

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
  rejected_reason?: string
  quality_score?: { score: string; date?: number }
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

type CreatedTemplate = Pick<Template, 'id' | 'status' | 'category'>

export type {
  CreatedTemplate,
  CreateTemplateRequest,
  NamedExample,
  Template,
  TemplateBody,
  TemplateButton,
  TemplateButtons,
  TemplateCategory,
  TemplateComponent,
  TemplateField,
  TemplateFooter,
  TemplateHeader,
  TemplateParameterFormat,
  TemplateStatus
}
