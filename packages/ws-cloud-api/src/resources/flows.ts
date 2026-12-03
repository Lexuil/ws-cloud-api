import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type { Cursors, PageInput } from '@/core/pagination'
import type { Flow, FlowCategory, FlowField, FlowValidationError } from '@/types/flows'

import { asRecords, asString, isRecord } from '@/core/guards'
import { collectPages, parsePage } from '@/core/pagination'

const LIST_ALL_PAGE_SIZE = 100

/** The content of a Flow, as an object or as text. */
type FlowJson = Record<string, unknown> | string

interface FlowFieldsInput<Field extends FlowField = FlowField> {
  /**
   * Return only these fields, plus the ID. By default, Meta returns the name, the status, the
   * categories and the validation errors.
   */
  fields?: readonly Field[]
}

interface ListFlowsInput<Field extends FlowField = FlowField>
  extends FlowFieldsInput<Field>, PageInput {}

type SelectedFlow<Field extends FlowField> = [Field] extends [never]
  ? Flow
  : Pick<Flow, Field | 'id'>

interface FlowPage<T> extends Cursors {
  flows: T[]
}

interface CreateFlowInput {
  /** Users do not see it. */
  name: string
  /** At least one. */
  categories: FlowCategory[]
  json?: FlowJson
  /** Publish it right away. It needs a `json` without errors. */
  publish?: boolean
  /** ID of a Flow to copy. */
  cloneFlowId?: string
  /** URL of the endpoint, for Flows with a JSON version of 3.0 or later. */
  endpointUri?: string
}

interface UpdateFlowInput {
  name?: string
  /** They replace the existing ones. */
  categories?: FlowCategory[]
  endpointUri?: string
  /** The Meta app of the Flow. Flows with an endpoint need one. */
  applicationId?: string
}

interface FlowPublicKey {
  publicKey: string
  /** `MISMATCH` means that it must be set again. */
  signatureStatus?: 'VALID' | 'MISMATCH' | (string & NonNullable<unknown>)
}

function toJsonText(json: FlowJson): string {
  return typeof json === 'string' ? json : JSON.stringify(json)
}

function parseValidationErrors(value: unknown): FlowValidationError[] {
  return Array.isArray(value) ? value : []
}

/** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/flowsapi */
class FlowsResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Returns one page of Flows. */
  async list<Field extends FlowField = never>(
    input: ListFlowsInput<Field> = {},
    options: RequestOptions = {}
  ): AsyncResult<FlowPage<SelectedFlow<Field>>> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const result = await this.http.json<{ data?: SelectedFlow<Field>[]; paging?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${businessAccountId.value}/flows`,
      query: {
        after: input.after,
        before: input.before,
        fields: input.fields?.join(','),
        limit: input.limit
      }
    })
    return result
      .andThen((response) => parsePage(response))
      .map(({ after, before, items }) => ({ after, before, flows: items }))
  }

  /** Returns the Flows of all the pages. Fails when any page fails. */
  async listAll<Field extends FlowField = never>(
    input: FlowFieldsInput<Field> = {},
    options: RequestOptions = {}
  ): AsyncResult<SelectedFlow<Field>[]> {
    return collectPages(async (after) => {
      const page = await this.list({ ...input, after, limit: LIST_ALL_PAGE_SIZE }, options)
      return page.map(({ flows, after: next }) => ({ after: next, items: flows }))
    })
  }

  async get<Field extends FlowField = never>(
    flowId: string,
    input: FlowFieldsInput<Field> = {},
    options: RequestOptions = {}
  ): AsyncResult<SelectedFlow<Field>> {
    const result = await this.http.json<SelectedFlow<Field>>({
      ...options,
      method: 'GET',
      path: `/${encodeURIComponent(flowId)}`,
      query: { fields: input.fields?.join(',') }
    })
    return result.map(({ data }) => data)
  }

  /** Downloads the content of a Flow. */
  async getJson(
    flowId: string,
    options: RequestOptions = {}
  ): AsyncResult<Record<string, unknown>> {
    const assets = await this.http.json<{ data?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${encodeURIComponent(flowId)}/assets`
    })
    if (assets.isErr()) {
      return err(assets.error)
    }
    const { data, status } = assets.value
    const asset = asRecords(data.data).find((item) => item['asset_type'] === 'FLOW_JSON')
    const url = asString(asset?.['download_url'])
    if (url === undefined) {
      return err({ code: 'INVALID_RESPONSE', message: 'The Flow has no JSON', status })
    }

    // The URL is signed, so the token is not sent to the file server.
    const file = await this.http.blob(url, { ...options, auth: 'none' })
    if (file.isErr()) {
      return err(file.error)
    }
    try {
      const json: unknown = JSON.parse(await file.value.data.text())
      if (isRecord(json)) {
        return ok(json)
      }
    } catch {
      // Reported below.
    }
    return err({
      code: 'INVALID_RESPONSE',
      message: 'Meta returned a Flow that is not valid JSON',
      status: file.value.status
    })
  }

  /**
   * Creates a Flow, as a draft unless `publish` is set. A Flow with errors in its JSON is created
   * too: check `validationErrors`.
   */
  async create(
    input: CreateFlowInput,
    options: RequestOptions = {}
  ): AsyncResult<{ flowId: string; validationErrors: FlowValidationError[] }> {
    const businessAccountId = this.http.businessAccountId
    if (businessAccountId.isErr()) {
      return err(businessAccountId.error)
    }
    const body = {
      categories: input.categories,
      clone_flow_id: input.cloneFlowId,
      endpoint_uri: input.endpointUri,
      flow_json: input.json === undefined ? undefined : toJsonText(input.json),
      name: input.name,
      publish: input.publish
    }
    const valid = await this.http.validate('flows.create', body)
    if (valid.isErr()) {
      return err(valid.error)
    }

    const result = await this.http.json<{ id?: unknown; validation_errors?: unknown }>({
      ...options,
      body,
      method: 'POST',
      path: `/${businessAccountId.value}/flows`
    })
    return result.andThen(({ data, status }) => {
      const flowId = asString(data.id)
      return flowId === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the Flow ID',
            status
          })
        : ok({ flowId, validationErrors: parseValidationErrors(data.validation_errors) })
    })
  }

  /** Changes the details of a Flow. To change its content, use `updateJson`. */
  async update(
    flowId: string,
    input: UpdateFlowInput,
    options: RequestOptions = {}
  ): AsyncResult<void> {
    const body = {
      application_id: input.applicationId,
      categories: input.categories,
      endpoint_uri: input.endpointUri,
      name: input.name
    }
    const valid = await this.http.validate('flows.update', body)
    if (valid.isErr()) {
      return err(valid.error)
    }
    return this.http.command({
      ...options,
      body,
      method: 'POST',
      path: `/${encodeURIComponent(flowId)}`
    })
  }

  /**
   * Replaces the content of a Flow, up to 10 MB. Meta saves it even when it has errors: check
   * `validationErrors`.
   */
  async updateJson(
    flowId: string,
    json: FlowJson,
    options: RequestOptions = {}
  ): AsyncResult<{ validationErrors: FlowValidationError[] }> {
    const body = new FormData()
    body.append('name', 'flow.json')
    body.append('asset_type', 'FLOW_JSON')
    body.append('file', new Blob([toJsonText(json)], { type: 'application/json' }), 'flow.json')

    const result = await this.http.json<{ validation_errors?: unknown }>({
      ...options,
      body,
      method: 'POST',
      path: `/${encodeURIComponent(flowId)}/assets`
    })
    return result.map(({ data }) => ({
      validationErrors: parseValidationErrors(data.validation_errors)
    }))
  }

  /**
   * Publishes a Flow, so that it can be sent to users. **It cannot be deleted afterwards**, only
   * deprecated.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/lifecycle
   */
  async publish(flowId: string, options: RequestOptions = {}): AsyncResult<void> {
    return this.http.command({
      ...options,
      method: 'POST',
      path: `/${encodeURIComponent(flowId)}/publish`
    })
  }

  /** Retires a published Flow: it can no longer be sent or opened. */
  async deprecate(flowId: string, options: RequestOptions = {}): AsyncResult<void> {
    return this.http.command({
      ...options,
      method: 'POST',
      path: `/${encodeURIComponent(flowId)}/deprecate`
    })
  }

  /** Deletes a Flow that was never published. */
  async delete(flowId: string, options: RequestOptions = {}): AsyncResult<void> {
    return this.http.command({
      ...options,
      method: 'DELETE',
      path: `/${encodeURIComponent(flowId)}`
    })
  }

  /**
   * Returns the key that WhatsApp uses to encrypt the requests to the endpoints of your Flows.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/whatsapp-business-encryption
   */
  async getPublicKey(options: RequestOptions = {}): AsyncResult<FlowPublicKey> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<Record<string, unknown>>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}/whatsapp_business_encryption`
    })
    return result.andThen(({ data, status }) => {
      const publicKey = asString(data['business_public_key'])
      return publicKey === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'The phone number has no public key',
            status
          })
        : ok({ publicKey, signatureStatus: asString(data['business_public_key_signature_status']) })
    })
  }

  /**
   * Sets the public key of the phone number: a 2048-bit RSA key in PEM format. Keep its private key
   * to use `decryptFlowRequest`. Each phone number needs its own call.
   *
   * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/flows/guides/whatsapp-business-encryption
   */
  async setPublicKey(publicKey: string, options: RequestOptions = {}): AsyncResult<void> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    return this.http.command({
      ...options,
      body: new URLSearchParams({ business_public_key: publicKey }),
      method: 'POST',
      path: `/${phoneNumberId.value}/whatsapp_business_encryption`
    })
  }
}

export { FlowsResource }
export type {
  CreateFlowInput,
  FlowFieldsInput,
  FlowJson,
  FlowPage,
  FlowPublicKey,
  ListFlowsInput,
  SelectedFlow,
  UpdateFlowInput
}
