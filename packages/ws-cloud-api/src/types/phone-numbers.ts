import type { HealthStatus } from './account'

/** Allows values that Meta can add, and keeps the autocomplete of the known ones. */
type OtherString = string & NonNullable<unknown>

/** A business phone number, in the format that Meta uses. Request the fields that you need. */
interface PhoneNumber {
  id: string
  display_phone_number?: string
  /** The display name. `name_status` tells whether it is approved. */
  verified_name?: string
  /** It must be `CONNECTED` to send and receive messages. */
  status?:
    | 'BANNED'
    | 'CONNECTED'
    | 'DELETED'
    | 'DISCONNECTED'
    | 'FLAGGED'
    | 'MIGRATED'
    | 'PENDING'
    | 'RATE_LIMITED'
    | 'RESTRICTED'
    | OtherString
  quality_rating?: 'GREEN' | 'YELLOW' | 'RED' | 'NA' | 'UNKNOWN' | OtherString
  code_verification_status?: 'VERIFIED' | 'NOT_VERIFIED' | 'EXPIRED' | OtherString
  name_status?:
    | 'APPROVED'
    | 'AVAILABLE_WITHOUT_REVIEW'
    | 'DECLINED'
    | 'EXPIRED'
    | 'PENDING_REVIEW'
    | 'NONE'
    | OtherString
  /** A display name that is under review. */
  new_display_name?: string
  new_name_status?: string
  country_code?: string
  country_dial_code?: string
  account_mode?: 'LIVE' | 'SANDBOX' | OtherString
  host_platform?: 'CLOUD_API' | 'ON_PREMISE' | 'NOT_APPLICABLE' | OtherString
  messaging_limit_tier?: string
  is_official_business_account?: boolean
  /** Whether the phone number can send messages, and why not. */
  health_status?: HealthStatus
  /** The URLs that receive the webhooks. The most specific one is used. */
  webhook_configuration?: {
    phone_number?: string
    whatsapp_business_account?: string
    application?: string
  }
}

type PhoneNumberField = keyof PhoneNumber

/**
 * What users see when they start a conversation: the prompts that they can tap, and the commands
 * that appear when they type `/`. Both arrive as text messages.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/conversational-components
 */
interface ConversationalAutomation {
  /** Up to 4, with up to 80 characters each and no emojis. */
  prompts?: string[]
  /** Up to 30, with unique names. */
  commands?: {
    /** Without the `/`. Up to 32 characters and no emojis. */
    command_name: string
    /** Up to 256 characters and no emojis. */
    command_description: string
  }[]
  /** Enables the welcome messages of new conversations. */
  enable_welcome_message?: boolean
}

/** Settings of a phone number, in the format that Meta uses. */
interface PhoneNumberSettings {
  calling?: { status?: 'enabled' | 'disabled' | OtherString } & Record<string, unknown>
  payload_encryption?: {
    status?: 'enabled' | 'disabled' | OtherString
    client_encryption_key_fingerprint?: string
    cloud_encryption_key?: string
  }
  storage_configuration?: {
    status?: 'default' | 'in_country_storage_enabled' | OtherString
    data_localization_region?: string
  }
}

/** Meta accepts one setting in each request. */
type PhoneNumberSettingsUpdate =
  | {
      calling: {
        status: 'enabled' | 'disabled'
        call_icon_visibility?: 'visible' | 'hidden'
        video?: { status: 'enabled' | 'disabled' }
        sip?: { status: 'enabled' | 'disabled' }
        srtp_key_exchange_protocol?: 'DTLS-SRTP' | 'SDES-SRTP'
      }
    }
  /**
   * Adds an `identity_key_hash` to the webhooks, to detect identity changes of a user. Meta's
   * reference calls the field `enabled`, but its guide has this name in a working example.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers#identity-change-check
   */
  | { user_identity_change: { enable_identity_key_check: boolean } }
  | { payload_encryption: { status: 'enabled' | 'disabled'; client_encryption_key?: string } }
  | { storage_configuration: { enabled: boolean; region?: string } }

type BusinessVertical =
  | 'ALCOHOL'
  | 'APPAREL'
  | 'AUTO'
  | 'BEAUTY'
  | 'EDU'
  | 'ENTERTAIN'
  | 'EVENT_PLAN'
  | 'FINANCE'
  | 'GOVT'
  | 'GROCERY'
  | 'HEALTH'
  | 'HOTEL'
  | 'NONPROFIT'
  | 'ONLINE_GAMBLING'
  | 'OTC_DRUGS'
  | 'OTHER'
  | 'PHYSICAL_GAMBLING'
  | 'PROF_SERVICES'
  | 'RESTAURANT'
  | 'RETAIL'
  | 'TRAVEL'

interface BusinessProfileFields {
  about?: string
  /** Up to 256 characters. */
  address?: string
  description?: string
  email?: string
  websites?: string[]
}

/** What users see about the business, in the format that Meta uses. */
interface BusinessProfile extends BusinessProfileFields {
  vertical?: BusinessVertical | OtherString
  profile_picture_url?: string
}

/** Only the fields that are present change. */
interface BusinessProfileUpdate extends BusinessProfileFields {
  vertical?: BusinessVertical
  /** Handle returned by `uploads.create`. */
  profile_picture_handle?: string
}

export type {
  BusinessProfile,
  BusinessProfileUpdate,
  BusinessVertical,
  ConversationalAutomation,
  PhoneNumber,
  PhoneNumberField,
  PhoneNumberSettings,
  PhoneNumberSettingsUpdate
}
