import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type { Cursors, PageInput } from '@/core/pagination'

import { asRecord, asRecords, asString } from '@/core/guards'
import { collectPages, parsePage } from '@/core/pagination'

/** The maximum of Meta. */
const LIST_ALL_PAGE_SIZE = 25

interface QrCode {
  code: string
  /** The text that the user finds written in the chat. */
  message?: string
  /** Opens the chat without the QR code, such as `https://wa.me/message/4O4YGZEG3RIVE1`. */
  link?: string
  /** Only when the QR code was created with `image`. */
  imageUrl?: string
}

interface CreateQrCodeInput {
  /** The text that the user finds written in the chat. Up to 140 characters. */
  message: string
  /** Format of the image. Meta recommends SVG. */
  image?: 'SVG' | 'PNG'
}

interface QrCodePage extends Cursors {
  qrCodes: QrCode[]
}

function parseQrCode(value: unknown): QrCode | undefined {
  const raw = asRecord(value)
  const code = asString(raw['code'])
  return code === undefined
    ? undefined
    : {
        code,
        imageUrl: asString(raw['qr_image_url']),
        link: asString(raw['deep_link_url']),
        message: asString(raw['prefilled_message'])
      }
}

/**
 * QR codes and short links that open a chat with the phone number, up to 2,000.
 *
 * @see https://developers.facebook.com/documentation/business-messaging/whatsapp/qr-codes
 */
class QrCodesResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Returns one page of QR codes, with up to 25. */
  async list(input: PageInput = {}, options: RequestOptions = {}): AsyncResult<QrCodePage> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<{ data?: unknown[]; paging?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}/message_qrdls`,
      query: { after: input.after, before: input.before, limit: input.limit }
    })
    return result
      .andThen((response) => parsePage(response))
      .map(({ after, before, items }) => ({
        after,
        before,
        qrCodes: items.map(parseQrCode).filter((qrCode) => qrCode !== undefined)
      }))
  }

  /** Returns the QR codes of all the pages. Fails when any page fails. */
  async listAll(options: RequestOptions = {}): AsyncResult<QrCode[]> {
    return collectPages(async (after) => {
      const page = await this.list({ after, limit: LIST_ALL_PAGE_SIZE }, options)
      return page.map(({ qrCodes, after: next }) => ({ after: next, items: qrCodes }))
    })
  }

  /** Returns `undefined` when the phone number does not have that QR code. */
  async get(code: string, options: RequestOptions = {}): AsyncResult<QrCode | undefined> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<{ data?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}/message_qrdls/${encodeURIComponent(code)}`
    })
    return result.map(({ data }) => parseQrCode(asRecords(data.data).at(0)))
  }

  async create(
    { message, image }: CreateQrCodeInput,
    options?: RequestOptions
  ): AsyncResult<QrCode> {
    return this.save({ generate_qr_image: image, prefilled_message: message }, options)
  }

  /** Changes the text of a QR code. The code and the link stay the same. */
  async update(code: string, message: string, options?: RequestOptions): AsyncResult<QrCode> {
    return this.save({ code, prefilled_message: message }, options)
  }

  /** Users that scan a deleted QR code see that it has expired. */
  async delete(code: string, options: RequestOptions = {}): AsyncResult<void> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    return this.http.command({
      ...options,
      method: 'DELETE',
      path: `/${phoneNumberId.value}/message_qrdls/${encodeURIComponent(code)}`
    })
  }

  private async save(
    body: { code?: string; prefilled_message: string; generate_qr_image?: 'SVG' | 'PNG' },
    options: RequestOptions = {}
  ): AsyncResult<QrCode> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const valid = await this.http.validate('qrCodes.save', body)
    if (valid.isErr()) {
      return err(valid.error)
    }
    const result = await this.http.json({
      ...options,
      body,
      method: 'POST',
      path: `/${phoneNumberId.value}/message_qrdls`
    })
    return result.andThen(({ data, status }) => {
      const qrCode = parseQrCode(data)
      return qrCode === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the QR code',
            status
          })
        : ok(qrCode)
    })
  }
}

export { QrCodesResource }
export type { CreateQrCodeInput, QrCode, QrCodePage }
