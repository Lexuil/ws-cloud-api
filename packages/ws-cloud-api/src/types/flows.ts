/** Allows values that Meta can add, and keeps the autocomplete of the known ones. */
type OtherString = string & NonNullable<unknown>

type FlowCategory =
  | 'SIGN_UP'
  | 'SIGN_IN'
  | 'APPOINTMENT_BOOKING'
  | 'LEAD_GENERATION'
  | 'CONTACT_US'
  | 'CUSTOMER_SUPPORT'
  | 'SURVEY'
  | 'OTHER'

type FlowStatus = 'DRAFT' | 'PUBLISHED' | 'DEPRECATED' | 'BLOCKED' | 'THROTTLED' | OtherString

interface FlowErrorPosition {
  line_start?: number
  line_end?: number
  column_start?: number
  column_end?: number
}

/** A problem in the Flow JSON. A Flow cannot be published until it has none. */
interface FlowValidationError extends FlowErrorPosition {
  error: string
  error_type: string
  message: string
  pointers?: (FlowErrorPosition & { path?: string })[]
}

interface FlowHealthStatus {
  can_send_message: 'AVAILABLE' | 'LIMITED' | 'BLOCKED' | OtherString
  entities?: {
    entity_type: string
    id: string
    can_send_message: 'AVAILABLE' | 'LIMITED' | 'BLOCKED' | OtherString
    errors?: { error_code: number; error_description: string; possible_solution?: string }[]
    additional_info?: string[]
  }[]
}

/** A Flow, in the format that Meta uses. The optional fields must be requested. */
interface Flow {
  id: string
  name: string
  status: FlowStatus
  categories: (FlowCategory | OtherString)[]
  validation_errors: FlowValidationError[]
  json_version?: string
  data_api_version?: string
  endpoint_uri?: string
  /** A public page to try the Flow. It expires after 30 days. */
  preview?: { preview_url: string; expires_at: string }
  whatsapp_business_account?: Record<string, unknown>
  application?: Record<string, unknown>
  /** Why the Flow cannot be sent, if there is a reason. */
  health_status?: FlowHealthStatus
}

type FlowField = keyof Flow

export type {
  Flow,
  FlowCategory,
  FlowErrorPosition,
  FlowField,
  FlowHealthStatus,
  FlowStatus,
  FlowValidationError
}
