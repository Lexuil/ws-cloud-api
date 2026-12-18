import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type { BusinessProfile, BusinessProfileUpdate } from '@/types/phone-numbers'

const FIELDS = 'about,address,description,email,profile_picture_url,websites,vertical'

/** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-profiles */
class ProfileResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Returns what users see about the business in the profile of the phone number. */
  async get(options: RequestOptions = {}): AsyncResult<BusinessProfile> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<{ data?: BusinessProfile[] }>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}/whatsapp_business_profile`,
      query: { fields: FIELDS }
    })
    return result.andThen(({ data, status }) => {
      const profile = Array.isArray(data.data) ? data.data.at(0) : undefined
      return profile === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the business profile',
            status
          })
        : ok(profile)
    })
  }

  /** Changes the fields that are present and keeps the others. */
  async update(profile: BusinessProfileUpdate, options: RequestOptions = {}): AsyncResult<void> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const body = { ...profile, messaging_product: 'whatsapp' }
    const valid = await this.http.validate('profile.update', body)
    if (valid.isErr()) {
      return err(valid.error)
    }
    return this.http.command({
      ...options,
      body,
      method: 'POST',
      path: `/${phoneNumberId.value}/whatsapp_business_profile`
    })
  }
}

export { ProfileResource }
