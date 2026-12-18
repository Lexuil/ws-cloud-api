import { err } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type { Cursors, PageInput } from '@/core/pagination'
import type {
  ConversationalAutomation,
  PhoneNumber,
  PhoneNumberField,
  PhoneNumberSettings,
  PhoneNumberSettingsUpdate
} from '@/types/phone-numbers'

import { collectPages, parsePage } from '@/core/pagination'

const LIST_ALL_PAGE_SIZE = 100

interface PhoneNumberFieldsInput {
  /** Return only these fields, plus the ID. Returns Meta's default ones when omitted. */
  fields?: readonly PhoneNumberField[]
}

interface ListPhoneNumbersInput extends PhoneNumberFieldsInput, PageInput {}

interface PhoneNumberPage extends Cursors {
  phoneNumbers: PhoneNumber[]
}

interface RequestCodeInput {
  method: 'SMS' | 'VOICE'
  /** Language of the message, such as `es` or `en_US`. */
  language: string
}

interface RegisterPhoneNumberInput {
  /**
   * The 6-digit PIN of the two-step verification. If the number has none yet, this one is set: keep
   * it, because Meta asks for it to register the number again.
   */
  pin: string
  /** Country where Meta stores the messages, such as `CH`. It enables local storage. */
  dataLocalizationRegion?: string
}

/**
 * Except for `list` and `listAll`, the methods act on the `phoneNumberId` of the client.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers
 */
class PhoneNumbersResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Returns one page of the phone numbers of the account. */
  async list(
    input: ListPhoneNumbersInput = {},
    options: RequestOptions = {}
  ): AsyncResult<PhoneNumberPage> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const result = await this.http.json<{ data?: PhoneNumber[]; paging?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${businessAccountId.value}/phone_numbers`,
      query: {
        after: input.after,
        before: input.before,
        fields: input.fields?.join(','),
        limit: input.limit
      }
    })
    return result
      .andThen((response) => parsePage(response))
      .map(({ after, before, items }) => ({ after, before, phoneNumbers: items }))
  }

  /** Returns the phone numbers of all the pages. Fails when any page fails. */
  async listAll(
    input: PhoneNumberFieldsInput = {},
    options: RequestOptions = {}
  ): AsyncResult<PhoneNumber[]> {
    return collectPages(async (after) => {
      const page = await this.list({ ...input, after, limit: LIST_ALL_PAGE_SIZE }, options)
      return page.map(({ phoneNumbers, after: next }) => ({ after: next, items: phoneNumbers }))
    })
  }

  async get(
    input: PhoneNumberFieldsInput = {},
    options: RequestOptions = {}
  ): AsyncResult<PhoneNumber> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<PhoneNumber>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}`,
      query: { fields: input.fields?.join(',') }
    })
    return result.map(({ data }) => data)
  }

  /**
   * Sends a code to the phone number, to verify that it is yours. Fails with the `metaCode` 136024
   * when it is already verified.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/phone-numbers#verify-phone-numbers
   */
  async requestCode(
    { method, language }: RequestCodeInput,
    options?: RequestOptions
  ): AsyncResult<void> {
    return this.post('/request_code', { code_method: method, language }, options)
  }

  /** Verifies the phone number with the code from `requestCode`. */
  async verifyCode(code: string, options?: RequestOptions): AsyncResult<void> {
    return this.post('/verify_code', { code }, options)
  }

  /**
   * Registers a verified phone number, so that it can be used with Cloud API. Meta allows 10
   * attempts every 72 hours.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/registration
   */
  async register(
    { pin, dataLocalizationRegion }: RegisterPhoneNumberInput,
    options?: RequestOptions
  ): AsyncResult<void> {
    return this.post(
      '/register',
      { data_localization_region: dataLocalizationRegion, messaging_product: 'whatsapp', pin },
      options
    )
  }

  /**
   * **The phone number stops sending and receiving messages** until it is registered again.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/registration#deregister
   */
  async deregister(options?: RequestOptions): AsyncResult<void> {
    return this.post('/deregister', undefined, options)
  }

  /**
   * Sets or changes the 6-digit PIN of the two-step verification.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/two-step-verification
   */
  async setPin(pin: string, options?: RequestOptions): AsyncResult<void> {
    return this.post('', { pin }, options)
  }

  /**
   * Sends a new display name to review, up to 10 times in 30 days. Check `new_name_status` with
   * `get`. Once it is approved, register the phone number again within 14 days.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/display-names
   */
  async updateDisplayName(name: string, options?: RequestOptions): AsyncResult<void> {
    return this.post('', { new_display_name: name }, options)
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-phone-number/settings-api */
  async getSettings(options: RequestOptions = {}): AsyncResult<PhoneNumberSettings> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<PhoneNumberSettings>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}/settings`
    })
    return result.map(({ data }) => data)
  }

  /**
   * Changes one setting.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-phone-number/settings-api
   */
  async updateSettings(
    settings: PhoneNumberSettingsUpdate,
    options?: RequestOptions
  ): AsyncResult<void> {
    return this.post('/settings', settings, options)
  }

  /** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/conversational-components */
  async getAutomation(options: RequestOptions = {}): AsyncResult<ConversationalAutomation> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<{ conversational_automation?: ConversationalAutomation }>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}`,
      query: { fields: 'conversational_automation' }
    })
    // The field can be missing when nothing is configured.
    return result.map(({ data }) => data.conversational_automation ?? {})
  }

  /**
   * Sets the prompts, the commands and the welcome message. Meta does not document whether the ones
   * that are left out are kept, so send all of them.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-account/conversational-automation-api
   */
  async updateAutomation(
    automation: ConversationalAutomation,
    options?: RequestOptions
  ): AsyncResult<void> {
    const valid = await this.http.validate('phoneNumbers.updateAutomation', automation)
    if (valid.isErr()) {
      return err(valid.error)
    }
    return this.post('/conversational_automation', automation, options)
  }

  private async post(
    path: string,
    body: object | undefined,
    options: RequestOptions = {}
  ): AsyncResult<void> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    return this.http.command({
      ...options,
      body,
      method: 'POST',
      path: `/${phoneNumberId.value}${path}`
    })
  }
}

export { PhoneNumbersResource }
export type {
  ListPhoneNumbersInput,
  PhoneNumberFieldsInput,
  PhoneNumberPage,
  RegisterPhoneNumberInput,
  RequestCodeInput
}
