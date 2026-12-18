import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type { Cursors, PageInput } from '@/core/pagination'
import type {
  CreatedTemplate,
  CreateLibraryTemplateRequest,
  LibraryTemplate,
  CreateTemplateRequest,
  EditTemplateRequest,
  Template,
  TemplateCategory,
  TemplateField,
  TemplateStatus
} from '@/types/templates'

import { asDate, asNumber, asRecords, asString } from '@/core/guards'
import { collectPages, parseCursors, parsePage } from '@/core/pagination'

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const LIST_ALL_PAGE_SIZE = 100

interface TemplateFieldsInput<Field extends TemplateField = TemplateField> {
  /** Return only these fields, plus the ID. Returns Meta's default ones when omitted. */
  fields?: readonly Field[]
}

interface ListAllTemplatesInput<
  Field extends TemplateField = TemplateField
> extends TemplateFieldsInput<Field> {
  status?: TemplateStatus
  /** Meta does not document whether it matches the whole name or a part of it. */
  name?: string
  category?: TemplateCategory
  /** Such as `es` or `en_US`. */
  language?: string
  /** Templates per page. */
  limit?: number
}

interface ListTemplatesInput<
  Field extends TemplateField = TemplateField
> extends ListAllTemplatesInput<Field> {
  /** Cursor from the previous page. */
  after?: string
  before?: string
}

interface TemplatePage<T> extends Cursors {
  templates: T[]
}

interface SearchLibraryInput extends PageInput {
  /** Text in the name, header, body or footer. */
  search?: string
  topic?: 'ACCOUNT_UPDATE' | 'CUSTOMER_FEEDBACK' | 'ORDER_MANAGEMENT' | 'PAYMENTS' | OtherString
  /** Such as `DELIVERY_UPDATE` or `PAYMENT_CONFIRMATION`. */
  usecase?: string
  industry?: 'E_COMMERCE' | 'FINANCIAL_SERVICES' | OtherString
  /** Such as `en_US`. */
  language?: string
  /** The exact name, such as `delivery_update_1`. */
  name?: string
}

interface LibraryPage extends Cursors {
  templates: LibraryTemplate[]
}

/** Allows values that Meta can add, and keeps the autocomplete of the known ones. */
type OtherString = string & NonNullable<unknown>

/** The whole template, or only the requested fields. */
type SelectedTemplate<Field extends TemplateField> = [Field] extends [never]
  ? Template
  : Pick<Template, Field | 'id'>

interface TemplateAnalyticsInput {
  /** Up to 10. */
  templateIds: string[]
  /** First day, up to 90 days ago. A `Date`, or a day such as `2026-01-31`. */
  start: Date | string
  end: Date | string
  /** Returns all of them when omitted. Meta has more for the Marketing Messages API. */
  metrics?: ('SENT' | 'DELIVERED' | 'READ' | 'CLICKED' | 'COST' | (string & NonNullable<unknown>))[]
  /** Returns the messages sent with Cloud API when omitted. */
  productType?: 'CLOUD_API' | 'MARKETING_MESSAGES_LITE_API'
  /** Use the time zone of the account instead of UTC. `start` and `end` must be days. */
  useAccountTimezone?: boolean
}

/** Metrics of one template in one day. The ones that were not requested are missing. */
interface TemplateAnalytics {
  templateId: string
  start?: Date
  end?: Date
  sent?: number
  delivered?: number
  read?: number
  /** Clicks on each button. `type` is a value such as `quick_reply_button` or `url_button`. */
  clicked: { type?: string; buttonText?: string; count?: number }[]
  /** `type` is a value such as `amount_spent` or `cost_per_delivered`. */
  cost: { type?: string; value?: number }[]
  /** The metrics as Meta sent them. */
  raw: Record<string, unknown>
}

/** Meta answers with Unix timestamps, or with days in the time zone of the account. */
function parseDay(value: unknown): Date | undefined {
  return typeof value === 'string' && DAY_PATTERN.test(value) ? new Date(value) : asDate(value)
}

function formatDay(value: Date | string): string | number {
  return typeof value === 'string' ? value : Math.floor(value.getTime() / 1000)
}

function parseAnalytics(raw: Record<string, unknown>): TemplateAnalytics {
  return {
    clicked: asRecords(raw['clicked']).map((click) => ({
      buttonText: asString(click['button_content']),
      count: asNumber(click['count']),
      type: asString(click['type'])
    })),
    cost: asRecords(raw['cost']).map((cost) => ({
      type: asString(cost['type']),
      value: asNumber(cost['value'])
    })),
    delivered: asNumber(raw['delivered']),
    end: parseDay(raw['end']),
    raw,
    read: asNumber(raw['read']),
    sent: asNumber(raw['sent']),
    start: parseDay(raw['start']),
    templateId: asString(raw['template_id']) ?? ''
  }
}

/** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-management */
class TemplatesResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Returns one page of templates. */
  async list<Field extends TemplateField = never>(
    input: ListTemplatesInput<Field> = {},
    options: RequestOptions = {}
  ): AsyncResult<TemplatePage<SelectedTemplate<Field>>> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }

    const result = await this.http.json<{ data?: unknown; paging?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${businessAccountId.value}/message_templates`,
      query: {
        after: input.after,
        before: input.before,
        category: input.category,
        fields: input.fields?.join(','),
        language: input.language,
        limit: input.limit,
        name: input.name,
        status: input.status?.toLowerCase()
      }
    })

    return result.andThen(({ data, status }) =>
      Array.isArray(data.data)
        ? ok({ ...parseCursors(data.paging), templates: data.data })
        : err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return a list of templates',
            status
          })
    )
  }

  /** Returns the templates of all the pages. Fails when any page fails. */
  async listAll<Field extends TemplateField = never>(
    input: ListAllTemplatesInput<Field> = {},
    options: RequestOptions = {}
  ): AsyncResult<SelectedTemplate<Field>[]> {
    return collectPages(async (after) => {
      const page = await this.list({ limit: LIST_ALL_PAGE_SIZE, ...input, after }, options)
      return page.map(({ templates, after: next }) => ({ after: next, items: templates }))
    })
  }

  async get<Field extends TemplateField = never>(
    templateId: string,
    input: TemplateFieldsInput<Field> = {},
    options: RequestOptions = {}
  ): AsyncResult<SelectedTemplate<Field>> {
    const result = await this.http.json<SelectedTemplate<Field>>({
      ...options,
      method: 'GET',
      path: `/${encodeURIComponent(templateId)}`,
      query: { fields: input.fields?.join(',') }
    })
    return result.map(({ data }) => data)
  }

  /** Creates a template and sends it to review. Upload media examples with `uploads.create`. */
  async create(
    template: CreateTemplateRequest,
    options: RequestOptions = {}
  ): AsyncResult<CreatedTemplate> {
    const valid = await this.http.validate('templates.create', template)
    if (valid.isErr()) {
      return err(valid.error)
    }
    return this.post(template, options)
  }

  /**
   * Searches the templates that Meta wrote. Create one with `createFromLibrary`.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-library
   */
  async searchLibrary(
    input: SearchLibraryInput = {},
    options: RequestOptions = {}
  ): AsyncResult<LibraryPage> {
    const result = await this.http.json<{ data?: LibraryTemplate[]; paging?: unknown }>({
      ...options,
      method: 'GET',
      // Meta's guide uses this path, without the ID of the account.
      path: '/message_template_library',
      query: {
        after: input.after,
        before: input.before,
        industry: input.industry,
        language: input.language,
        limit: input.limit,
        name: input.name,
        search: input.search,
        topic: input.topic,
        usecase: input.usecase
      }
    })
    return result
      .andThen((response) => parsePage(response))
      .map(({ after, before, items }) => ({ after, before, templates: items }))
  }

  /**
   * Creates a template from one of the library. Its fixed content cannot be edited, and Meta checks
   * the values of its parameters when it is sent.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-library
   */
  async createFromLibrary(
    template: CreateLibraryTemplateRequest,
    options: RequestOptions = {}
  ): AsyncResult<CreatedTemplate> {
    const valid = await this.http.validate('templates.createFromLibrary', template)
    if (valid.isErr()) {
      return err(valid.error)
    }
    return this.post(template, options)
  }

  /**
   * Edits a template and sends it to review. The components replace all the existing ones.
   *
   * Only approved, rejected and paused templates can be edited, and approved ones only once a day
   * and 10 times in 30 days.
   */
  async edit(
    templateId: string,
    changes: EditTemplateRequest,
    options: RequestOptions = {}
  ): AsyncResult<void> {
    const valid = await this.http.validate('templates.edit', changes)
    if (valid.isErr()) {
      return err(valid.error)
    }
    const result = await this.http.json({
      ...options,
      body: changes,
      method: 'POST',
      path: `/${encodeURIComponent(templateId)}`
    })
    return result.map(() => undefined)
  }

  /**
   * Deletes up to 100 templates by their IDs. If one of the IDs is not valid, none is deleted.
   *
   * After deleting an approved template, its name cannot be used again for 30 days.
   */
  async delete(templateIds: string[], options: RequestOptions = {}): AsyncResult<void> {
    return this.deleteWhere({ hsm_ids: `[${templateIds.join(',')}]` }, options)
  }

  /** Deletes the templates with this name **in all languages**. */
  async deleteByName(name: string, options: RequestOptions = {}): AsyncResult<void> {
    return this.deleteWhere({ name }, options)
  }

  /**
   * Returns the daily metrics of some templates. Fails with the `metaCode` 200007 until the account
   * has enabled them with `enableAnalytics` or in WhatsApp Manager.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/analytics#template-analytics
   */
  async getAnalytics(
    input: TemplateAnalyticsInput,
    options: RequestOptions = {}
  ): AsyncResult<TemplateAnalytics[]> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }

    return collectPages(async (after) => {
      const result = await this.http.json<{ data?: unknown; paging?: unknown }>({
        ...options,
        method: 'GET',
        path: `/${businessAccountId.value}/template_analytics`,
        query: {
          after,
          end: formatDay(input.end),
          granularity: 'DAILY',
          metric_types: input.metrics?.join(','),
          product_type: input.productType,
          start: formatDay(input.start),
          template_ids: `[${input.templateIds.join(',')}]`,
          use_waba_timezone: input.useAccountTimezone
        }
      })

      return result.andThen(({ data, status }) =>
        Array.isArray(data.data)
          ? ok({
              after: parseCursors(data.paging).after,
              items: asRecords(data.data)
                .flatMap((group) => asRecords(group['data_points']))
                .map(parseAnalytics)
            })
          : err({
              code: 'INVALID_RESPONSE' as const,
              message: 'Meta did not return the template analytics',
              status
            })
      )
    })
  }

  /**
   * Enables template analytics for the account. **It cannot be undone**, and it lets Meta track the
   * clicks on links and use anonymized chat data.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/analytics#confirming-template-analytics
   */
  async enableAnalytics(options: RequestOptions = {}): AsyncResult<void> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const result = await this.http.json({
      ...options,
      method: 'POST',
      path: `/${businessAccountId.value}`,
      query: { is_enabled_for_insights: true }
    })
    return result.map(() => undefined)
  }

  private async post(
    template: CreateTemplateRequest | CreateLibraryTemplateRequest,
    options: RequestOptions
  ): AsyncResult<CreatedTemplate> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const result = await this.http.json<CreatedTemplate>({
      ...options,
      body: template,
      method: 'POST',
      path: `/${businessAccountId.value}/message_templates`
    })

    return result.andThen(({ data, status }) =>
      asString(data.id) === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the template ID',
            status
          })
        : ok(data)
    )
  }

  private async deleteWhere(
    query: { hsm_ids: string } | { name: string },
    options: RequestOptions
  ): AsyncResult<void> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const result = await this.http.json({
      ...options,
      method: 'DELETE',
      path: `/${businessAccountId.value}/message_templates`,
      query
    })
    return result.map(() => undefined)
  }
}

export { TemplatesResource }
export type {
  LibraryPage,
  ListAllTemplatesInput,
  ListTemplatesInput,
  SearchLibraryInput,
  SelectedTemplate,
  TemplateAnalytics,
  TemplateAnalyticsInput,
  TemplateFieldsInput,
  TemplatePage
}
