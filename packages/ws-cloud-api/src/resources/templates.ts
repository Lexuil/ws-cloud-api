import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type {
  CreatedTemplate,
  CreateTemplateRequest,
  Template,
  TemplateField
} from '@/types/templates'

import { asRecord, asString } from '@/core/guards'

interface ListTemplatesInput<Field extends TemplateField = TemplateField> {
  /** Return only these fields, plus the ID. Returns Meta's default ones when omitted. */
  fields?: readonly Field[]
  /** Templates per page. */
  limit?: number
  /** Cursor from the previous page. */
  after?: string
  before?: string
}

interface TemplatePage<T> {
  templates: T[]
  /** Cursor of the next page. Missing on the last one. */
  after?: string
  /** Cursor of the previous page. Missing on the first one. */
  before?: string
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
  ): AsyncResult<TemplatePage<[Field] extends [never] ? Template : Pick<Template, Field | 'id'>>> {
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
        fields: input.fields?.join(','),
        limit: input.limit
      }
    })

    return result.andThen(({ data, status }) => {
      if (!Array.isArray(data.data)) {
        return err({
          code: 'INVALID_RESPONSE' as const,
          message: 'Meta did not return a list of templates',
          status
        })
      }
      // Meta sends both cursors on every page. Only the links tell whether there are more.
      const paging = asRecord(data.paging)
      const cursors = asRecord(paging['cursors'])
      return ok({
        after: paging['next'] === undefined ? undefined : asString(cursors['after']),
        before: paging['previous'] === undefined ? undefined : asString(cursors['before']),
        templates: data.data
      })
    })
  }

  /** Creates a template and sends it to review. */
  async create(
    template: CreateTemplateRequest,
    options: RequestOptions = {}
  ): AsyncResult<CreatedTemplate> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }

    const valid = await this.http.validate('templates.create', template)
    if (valid.isErr()) {
      return err(valid.error)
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
}

export { TemplatesResource }
export type { ListTemplatesInput, TemplatePage }
