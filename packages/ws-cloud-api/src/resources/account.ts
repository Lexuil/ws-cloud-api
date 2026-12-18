import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type {
  BusinessAccount,
  BusinessAccountField,
  PricingCategory,
  PricingDimension,
  PricingGranularity,
  PricingType
} from '@/types/account'

import { asDate, asNumber, asRecord, asRecords, asString } from '@/core/guards'

interface BusinessAccountFieldsInput<Field extends BusinessAccountField = BusinessAccountField> {
  /**
   * Return only these fields, plus the ID. By default, Meta returns the name, the currency, the time
   * zone and the template namespace.
   */
  fields?: readonly Field[]
}

type SelectedBusinessAccount<Field extends BusinessAccountField> = [Field] extends [never]
  ? BusinessAccount
  : Pick<BusinessAccount, Field | 'id'>

interface PricingAnalyticsInput {
  /** Up to one year ago. */
  start: Date
  end: Date
  granularity: PricingGranularity
  /** Splits the results by these values. Without them, each period has a single total. */
  dimensions?: PricingDimension[]
  /** Only these phone numbers, as they are displayed. All of them when omitted. */
  phoneNumbers?: string[]
  /** Only these countries, as 2-letter codes such as `CO`. */
  countryCodes?: string[]
  /** Both when omitted. Meta leaves the cost out for accounts that use a partner's credit line. */
  metrics?: ('COST' | 'VOLUME')[]
  pricingTypes?: PricingType[]
  pricingCategories?: PricingCategory[]
}

/** Messages delivered in one period. Only the requested dimensions are present. */
interface PricingDataPoint {
  start?: Date
  end?: Date
  /** Delivered messages. */
  volume?: number
  /** In the currency of the account. */
  cost?: number
  phoneNumber?: string
  country?: string
  pricingType?: PricingType
  pricingCategory?: PricingCategory
  /**
   * Volume tier, as `<lower>:<upper>`, where the upper bound can be `MAX`. Missing in free messages.
   * It needs the `TIER`, `PRICING_CATEGORY` and `COUNTRY` dimensions.
   */
  tier?: string
}

/** Writes the arguments of a field, such as `.granularity(DAILY)`, and leaves out empty ones. */
function toFieldArguments(values: Record<string, string | number | string[] | undefined>): string {
  return Object.entries(values)
    .map(([name, value]) => {
      const text = Array.isArray(value) ? value.join(',') : value
      return text === undefined || text === '' ? '' : `.${name}(${text})`
    })
    .join('')
}

function toTimestamp(date: Date): number {
  return Math.floor(date.getTime() / 1000)
}

function parseDataPoint(raw: Record<string, unknown>): PricingDataPoint {
  return {
    cost: asNumber(raw['cost']),
    country: asString(raw['country']),
    end: asDate(raw['end']),
    phoneNumber: asString(raw['phone_number']),
    pricingCategory: asString(raw['pricing_category']),
    pricingType: asString(raw['pricing_type']),
    start: asDate(raw['start']),
    tier: asString(raw['tier']),
    volume: asNumber(raw['volume'])
  }
}

/**
 * The WhatsApp Business Account of the client: its details, its health and what it spends.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-account/whatsapp-business-account-api
 */
class AccountResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /**
   * Returns the details of the account. Request `health_status` to know whether it can send
   * messages, and why not.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/support/health-status
   */
  async get<Field extends BusinessAccountField = never>(
    input: BusinessAccountFieldsInput<Field> = {},
    options: RequestOptions = {}
  ): AsyncResult<SelectedBusinessAccount<Field>> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const result = await this.http.json<SelectedBusinessAccount<Field>>({
      ...options,
      method: 'GET',
      path: `/${businessAccountId.value}`,
      query: { fields: input.fields?.join(',') }
    })
    return result.map(({ data }) => data)
  }

  /**
   * Returns the number and the cost of the delivered messages in each period. The data is not real
   * time.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/analytics#pricing-analytics
   */
  async getPricingAnalytics(
    input: PricingAnalyticsInput,
    options: RequestOptions = {}
  ): AsyncResult<PricingDataPoint[]> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const field = `pricing_analytics${toFieldArguments({
      start: toTimestamp(input.start),
      end: toTimestamp(input.end),
      granularity: input.granularity,
      phone_numbers: input.phoneNumbers,
      country_codes: input.countryCodes,
      metric_types: input.metrics,
      pricing_types: input.pricingTypes,
      pricing_categories: input.pricingCategories,
      dimensions: input.dimensions
    })}`
    const result = await this.http.json<{ pricing_analytics?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${businessAccountId.value}`,
      query: { fields: field }
    })
    return result.andThen(({ data, status }) => {
      // The Graph API can leave out a field that has no data.
      if (data.pricing_analytics === undefined) {
        return ok([])
      }
      const analytics = asRecord(data.pricing_analytics)
      return Array.isArray(analytics['data'])
        ? ok(
            asRecords(analytics['data'])
              .flatMap((group) => asRecords(group['data_points']))
              .map(parseDataPoint)
          )
        : err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the pricing analytics',
            status
          })
    })
  }
}

export { AccountResource }
export type {
  BusinessAccountFieldsInput,
  PricingAnalyticsInput,
  PricingDataPoint,
  SelectedBusinessAccount
}
