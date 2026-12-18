import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'

import { asBoolean, asRecord, asRecords, asString } from '@/core/guards'

const OBJECT = 'whatsapp_business_account'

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

/** The fields of the webhooks that an app receives, and where. */
interface AppSubscription {
  /** `whatsapp_business_account` for WhatsApp. Other products of the app can appear too. */
  object?: string
  callbackUrl?: string
  active?: boolean
  fields: { name?: string; version?: string }[]
}

interface SubscribeAppInput {
  /** Receives a request to verify it, which must be answered with `verifyChallenge`. */
  callbackUrl: string
  verifyToken: string
  /** Fields such as `messages` or `message_template_status_update`. */
  fields: string[]
  /** Include the new values in the webhooks. */
  includeValues?: boolean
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

  /**
   * Returns the fields that the app receives, and its URL. It needs `appId` and `appSecret`, so use
   * it only on a server.
   *
   * @see https://developers.facebook.com/docs/graph-api/reference/app/subscriptions
   */
  async listAppSubscriptions(options: RequestOptions = {}): AsyncResult<AppSubscription[]> {
    const appId = this.http.appId
    if (appId.isErr()) {
      return err(appId.error)
    }
    const result = await this.http.json<{ data?: unknown }>({
      ...options,
      auth: 'app',
      method: 'GET',
      path: `/${encodeURIComponent(appId.value)}/subscriptions`
    })
    return result.andThen(({ data, status }) =>
      Array.isArray(data.data)
        ? ok(
            asRecords(data.data).map((subscription) => ({
              active: asBoolean(subscription['active']),
              callbackUrl: asString(subscription['callback_url']),
              // The reference describes strings and the guide shows objects.
              fields: (Array.isArray(subscription['fields']) ? subscription['fields'] : []).map(
                (field: unknown) =>
                  typeof field === 'string'
                    ? { name: field }
                    : {
                        name: asString(asRecord(field)['name']),
                        version: asString(asRecord(field)['version'])
                      }
              ),
              object: asString(subscription['object'])
            }))
          )
        : err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the subscriptions of the app',
            status
          })
    )
  }

  /**
   * Sets the URL of the app and adds fields to its WhatsApp webhooks, without removing the others.
   * Meta first sends a request to verify the URL. It needs `appId` and `appSecret`, so use it only
   * on a server.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint
   */
  async subscribeApp(input: SubscribeAppInput, options: RequestOptions = {}): AsyncResult<void> {
    const appId = this.http.appId
    if (appId.isErr()) {
      return err(appId.error)
    }
    return this.http.command({
      ...options,
      auth: 'app',
      body: {
        callback_url: input.callbackUrl,
        fields: input.fields,
        include_values: input.includeValues,
        object: OBJECT,
        verify_token: input.verifyToken
      },
      method: 'POST',
      path: `/${encodeURIComponent(appId.value)}/subscriptions`
    })
  }

  /**
   * The app stops receiving these fields of the WhatsApp webhooks. **Without `fields`, it stops
   * receiving all of them.** It needs `appId` and `appSecret`, so use it only on a server.
   *
   * @see https://developers.facebook.com/docs/graph-api/reference/app/subscriptions
   */
  async unsubscribeApp(fields?: string[], options: RequestOptions = {}): AsyncResult<void> {
    const appId = this.http.appId
    if (appId.isErr()) {
      return err(appId.error)
    }
    return this.http.command({
      ...options,
      auth: 'app',
      method: 'DELETE',
      path: `/${encodeURIComponent(appId.value)}/subscriptions`,
      query: { fields: fields?.join(','), object: OBJECT }
    })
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
export type { AppSubscription, SubscribeAppInput, SubscribedApp, WebhookCallback }
