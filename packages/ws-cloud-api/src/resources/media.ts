import { err, ok } from 'neverthrow'

import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'

import { asNumber, asString } from '@/core/guards'

const MEDIA_TIMEOUT_MS = 120_000

interface UploadMediaInput {
  /** The MIME type of the file must be set and match its content. */
  file: Blob
  filename?: string
}

interface MediaInfo {
  mediaId: string
  /** Valid for 5 minutes, and only with the access token. */
  url: string
  mimeType?: string
  sha256?: string
  fileSize?: number
}

interface DownloadedMedia extends Omit<MediaInfo, 'url'> {
  file: Blob
}

function withMediaTimeout(options: RequestOptions): RequestOptions {
  return { ...options, timeoutMs: options.timeoutMs ?? MEDIA_TIMEOUT_MS }
}

/** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media */
class MediaResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Uploads a file to use in messages. It is available for 30 days. */
  async upload(
    { file, filename }: UploadMediaInput,
    options: RequestOptions = {}
  ): AsyncResult<{ mediaId: string }> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    if (file.type === '') {
      const message = 'The file has no MIME type'
      return err({
        code: 'VALIDATION_ERROR',
        issues: [{ message, path: ['file', 'type'] }],
        message
      })
    }

    const body = new FormData()
    body.append('messaging_product', 'whatsapp')
    body.append('type', file.type)
    body.append('file', file, filename ?? (file instanceof File ? file.name : 'file'))

    const result = await this.http.json<{ id?: unknown }>({
      ...withMediaTimeout(options),
      body,
      method: 'POST',
      path: `/${phoneNumberId.value}/media`
    })

    return result.andThen(({ data, status }) => {
      const mediaId = asString(data.id)
      return mediaId === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the media ID',
            status
          })
        : ok({ mediaId })
    })
  }

  /** Returns the details of a file and a temporary URL to download it. */
  async get(mediaId: string, options: RequestOptions = {}): AsyncResult<MediaInfo> {
    const result = await this.http.json<Record<string, unknown>>({
      ...options,
      method: 'GET',
      path: `/${encodeURIComponent(mediaId)}`
    })

    return result.andThen(({ data, status }) => {
      const url = asString(data['url'])
      return url === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the media URL',
            status
          })
        : ok({
            fileSize: asNumber(data['file_size']),
            mediaId,
            mimeType: asString(data['mime_type']),
            sha256: asString(data['sha256']),
            url
          })
    })
  }

  /** Downloads a file. The ones received in webhooks are available for 7 days. */
  async download(mediaId: string, options: RequestOptions = {}): AsyncResult<DownloadedMedia> {
    const info = await this.get(mediaId, options)
    if (info.isErr()) {
      return err(info.error)
    }

    const { url, ...details } = info.value
    const file = await this.http.blob(url, withMediaTimeout(options))
    return file.isErr() ? err(file.error) : ok({ ...details, file: file.value.data })
  }

  async delete(mediaId: string, options: RequestOptions = {}): AsyncResult<void> {
    const result = await this.http.json({
      ...options,
      method: 'DELETE',
      path: `/${encodeURIComponent(mediaId)}`
    })
    return result.map(() => undefined)
  }
}

export { MediaResource }
export type { DownloadedMedia, MediaInfo, UploadMediaInput }
