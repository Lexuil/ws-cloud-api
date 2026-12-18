import { err, ok } from 'neverthrow'

import type { WhatsAppError } from '@/core/errors'
import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'

import { asNumber, asString } from '@/core/guards'

import { FILE_TIMEOUT_MS, getFilename, requireFileType } from './files'

interface CreateUploadInput {
  /** PDF, JPEG, PNG or MP4, with its MIME type. */
  file: Blob
  filename?: string
}

function isInterruption(error: WhatsAppError): boolean {
  return (
    error.code === 'NETWORK_ERROR' ||
    error.code === 'TIMEOUT' ||
    (error.code === 'API_ERROR' && error.category === 'temporary')
  )
}

/** @see https://developers.facebook.com/docs/graph-api/guides/upload */
class UploadsResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /**
   * Uploads a file and returns a handle, which is the example that templates with media need in
   * `header_handle`. To send a file in a message, use `media.upload`.
   *
   * When the client has `retry`, an interrupted upload continues from where it stopped.
   */
  async create(
    { file, filename }: CreateUploadInput,
    options: RequestOptions = {}
  ): AsyncResult<{ handle: string }> {
    const appId = this.http.appId
    if (appId.isErr()) {
      return err(appId.error)
    }
    const type = requireFileType(file)
    if (type.isErr()) {
      return err(type.error)
    }

    const session = await this.http.json<{ id?: unknown }>({
      ...options,
      method: 'POST',
      path: `/${appId.value}/uploads`,
      query: {
        file_length: file.size,
        file_name: getFilename(file, filename),
        file_type: type.value
      }
    })
    if (session.isErr()) {
      return err(session.error)
    }
    const sessionId = asString(session.value.data.id)
    if (sessionId === undefined) {
      return err({
        code: 'INVALID_RESPONSE',
        message: 'Meta did not return the upload session',
        status: session.value.status
      })
    }

    return this.http.retry(isInterruption, options.signal, async (attempt) => {
      const offset = attempt === 1 ? ok(0) : await this.getOffset(sessionId, options)
      return offset.isErr() ? err(offset.error) : this.send(sessionId, file, offset.value, options)
    })
  }

  private async getOffset(sessionId: string, options: RequestOptions): AsyncResult<number> {
    const result = await this.http.json<{ file_offset?: unknown }>({
      ...options,
      auth: 'upload',
      method: 'GET',
      path: `/${sessionId}`
    })
    return result.map(({ data }) => asNumber(data.file_offset) ?? 0)
  }

  private async send(
    sessionId: string,
    file: Blob,
    offset: number,
    options: RequestOptions
  ): AsyncResult<{ handle: string }> {
    const result = await this.http.json<{ h?: unknown }>({
      ...options,
      auth: 'upload',
      body: file.slice(offset),
      headers: { file_offset: String(offset) },
      method: 'POST',
      path: `/${sessionId}`,
      timeoutMs: options.timeoutMs ?? FILE_TIMEOUT_MS
    })
    return result.andThen(({ data, status }) => {
      const handle = asString(data.h)
      return handle === undefined
        ? err({
            code: 'INVALID_RESPONSE' as const,
            message: 'Meta did not return the file handle',
            status
          })
        : ok({ handle })
    })
  }
}

export { UploadsResource }
export type { CreateUploadInput }
