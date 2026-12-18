/** Allows values that Meta can add, and keeps the autocomplete of the known ones. */
type OtherString = string & NonNullable<unknown>

type SendAvailability = 'AVAILABLE' | 'LIMITED' | 'BLOCKED' | OtherString

/** Whether an account, a phone number or a template can send messages, and why not. */
interface HealthStatus {
  /** `BLOCKED` when any entity is blocked, else `LIMITED` when any is limited. */
  can_send_message?: SendAvailability
  entities?: {
    entity_type?: 'WABA' | 'BUSINESS' | 'APP' | 'PHONE_NUMBER' | 'MESSAGE_TEMPLATE' | OtherString
    id?: string
    can_send_message?: SendAvailability
    /** Only for phone numbers and apps. */
    can_receive_call_sip?: SendAvailability
    /** Why the entity is `LIMITED`. */
    additional_info?: string[]
    /** Why the entity is `BLOCKED`. */
    errors?: { error_code?: number; error_description?: string; possible_solution?: string }[]
  }[]
}

/**
 * A WhatsApp Business Account, in the format that Meta uses. Request the fields that you need.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-account/whatsapp-business-account-api
 */
interface BusinessAccount {
  id: string
  name?: string
  /** Currency of the payments, such as `USD`. */
  currency?: string
  /** Meta's ID of the time zone, such as `1`. */
  timezone_id?: string
  message_template_namespace?: string
  account_review_status?: 'APPROVED' | 'DEFERRED' | 'PENDING' | 'REJECTED' | OtherString
  /** Meta has sent these values both in uppercase and in lowercase. */
  business_verification_status?:
    | 'EXPIRED'
    | 'FAILED'
    | 'INELIGIBLE'
    | 'NOT_VERIFIED'
    | 'PENDING'
    | 'PENDING_NEED_MORE_INFO'
    | 'PENDING_SUBMISSION'
    | 'REJECTED'
    | 'REVOKED'
    | 'VERIFIED'
    | OtherString
  /** Country of the business that owns the account. */
  country?: string
  primary_business_location?: string
  ownership_type?: 'CLIENT_OWNED' | 'ON_BEHALF_OF' | 'SELF' | OtherString
  status?: string
  health_status?: HealthStatus
  /** Whether template analytics are enabled. */
  is_enabled_for_insights?: boolean
  /** Conversations that the business can start in 24 hours. */
  whatsapp_business_manager_messaging_limit?:
    | 'TIER_50'
    | 'TIER_250'
    | 'TIER_2K'
    | 'TIER_10K'
    | 'TIER_100K'
    | 'TIER_UNLIMITED'
    | 'UNTIERED'
    | OtherString
  marketing_messages_lite_api_status?:
    | 'INELIGIBLE'
    | 'ELIGIBLE'
    | 'ONBOARDED'
    | 'UNKNOWN'
    | OtherString
}

type BusinessAccountField = keyof BusinessAccount

type PricingGranularity = 'HALF_HOUR' | 'DAILY' | 'MONTHLY'

type PricingDimension = 'COUNTRY' | 'PHONE' | 'PRICING_CATEGORY' | 'PRICING_TYPE' | 'TIER'

type PricingType =
  | 'REGULAR'
  | 'FREE_CUSTOMER_SERVICE'
  | 'FREE_ENTRY_POINT'
  | 'FREE_GROUP_CUSTOMER_SERVICE'
  | OtherString

type PricingCategory =
  | 'AUTHENTICATION'
  | 'AUTHENTICATION_INTERNATIONAL'
  | 'MARKETING'
  | 'MARKETING_LITE'
  | 'SERVICE'
  | 'UTILITY'
  | 'REFERRAL_CONVERSION'
  | OtherString

export type {
  BusinessAccount,
  BusinessAccountField,
  HealthStatus,
  PricingCategory,
  PricingDimension,
  PricingGranularity,
  PricingType,
  SendAvailability
}
