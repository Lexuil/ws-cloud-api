import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'

import { asRecord, asRecords, asString } from '@/core/guards'

interface WebhookCallback {
  /** URL that receives the webhooks instead of the one of the app. Up to 200 characters. */
  callbackUrl: string
  /** Meta sends it to the URL, which must answer with `verifyChallenge`. */
  verifyToken: string
}

interface SubscribedApp {
  appId?: string
  name?: string
  link?: string
  /** Set when the account uses a URL other than the one of the app. */
  callbackUrl?: string
}

/**
 * Decides which apps and URLs receive the webhooks. To read them, use `ws-cloud-api/webhooks`.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/override
 */
class WebhooksResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Returns the apps that receive the webhooks of the account. */
  async listApps(options: RequestOptions = {}): AsyncResult<SubscribedApp[]> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const result = await this.http.json<{ data?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${businessAccountId.value}/subscribed_apps`
    })
    return result.andThen(({ data, status }) =>
      Array.isArray(data.data)
        ? ok(
            asRecords(data.data).map((subscription) => {
              const app = asRecord(subscription['whatsapp_business_api_data'])
              return {
                appId: asString(app['id']),
                callbackUrl: asString(subscription['override_callback_uri']),
                link: asString(app['link']),
                name: asString(app['name'])
              }
            })
          )
        : err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the subscribed apps',
            status
          })
    )
  }

  /**
   * Subscribes the app of the token to the webhooks of the account. With a `callback`, the account
   * uses that URL, except for the webhooks about templates and the account itself. **Without it, a
   * URL that was set before is removed.**
   */
  async subscribe(callback?: WebhookCallback, options: RequestOptions = {}): AsyncResult<void> {
    return this.changeSubscription(
      'POST',
      callback && {
        override_callback_uri: callback.callbackUrl,
        verify_token: callback.verifyToken
      },
      options
    )
  }

  /** The app of the token **stops receiving the webhooks** of the account. */
  async unsubscribe(options: RequestOptions = {}): AsyncResult<void> {
    return this.changeSubscription('DELETE', undefined, options)
  }

  /**
   * Sends the webhooks of the phone number to another URL. The ones about templates and the account
   * still go to the URL of the app.
   */
  async setPhoneNumberCallback(
    callback: WebhookCallback,
    options?: RequestOptions
  ): AsyncResult<void> {
    return this.configurePhoneNumber(
      { override_callback_uri: callback.callbackUrl, verify_token: callback.verifyToken },
      options
    )
  }

  /** The phone number uses the URL of the account again, or else the one of the app. */
  async removePhoneNumberCallback(options?: RequestOptions): AsyncResult<void> {
    return this.configurePhoneNumber({ override_callback_uri: '' }, options)
  }

  private async changeSubscription(
    method: 'POST' | 'DELETE',
    body: object | undefined,
    options: RequestOptions
  ): AsyncResult<void> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    return this.http.command({
      ...options,
      body,
      method,
      path: `/${businessAccountId.value}/subscribed_apps`
    })
  }

  private async configurePhoneNumber(
    configuration: { override_callback_uri: string; verify_token?: string },
    options: RequestOptions = {}
  ): AsyncResult<void> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    return this.http.command({
      ...options,
      body: { webhook_configuration: configuration },
      method: 'POST',
      path: `/${phoneNumberId.value}`
    })
  }
}

export { WebhooksResource }
export type { SubscribedApp, WebhookCallback }
