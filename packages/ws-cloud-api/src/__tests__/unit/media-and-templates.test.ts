import { describe, expect, it } from 'vite-plus/test'

import { BASE_URL, getRequest, json, makeClient, metaError, mockFetch } from '../helpers'

const info = {
  file_size: '7',
  id: 'MEDIA',
  messaging_product: 'whatsapp',
  mime_type: 'image/png',
  sha256: 'HASH',
  url: 'https://lookaside.fbsbx.com/whatsapp?mid=1'
}

describe('media', () => {
  it('uploads a file as a form', async () => {
    const fetch = mockFetch(json({ id: 'MEDIA' }))
    const file = new Blob(['content'], { type: 'image/png' })
    const result = await makeClient(fetch).media.upload({ file, filename: 'a.png' })

    const { body, headers } = getRequest(fetch)
    expect(result._unsafeUnwrap()).toEqual({ mediaId: 'MEDIA' })
    // Only `fetch` knows the boundary of the form.
    expect(headers.has('content-type')).toBe(false)
    const form = body instanceof FormData ? body : new FormData()
    expect(form.get('messaging_product')).toBe('whatsapp')
    expect(form.get('type')).toBe('image/png')
    expect(form.get('file')).toMatchObject({ name: 'a.png', size: 7, type: 'image/png' })
  })

  it('rejects a file without a MIME type', async () => {
    const fetch = mockFetch()
    const result = await makeClient(fetch).media.upload({ file: new Blob(['content']) })
    expect(result._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('downloads a file from its ID', async () => {
    const fetch = mockFetch(json(info), new Response('content'))
    const result = await makeClient(fetch).media.download('MEDIA')

    const { file, ...details } = result._unsafeUnwrap()
    expect(await file.text()).toBe('content')
    expect(details).toEqual({
      fileSize: 7,
      mediaId: 'MEDIA',
      mimeType: 'image/png',
      sha256: 'HASH'
    })
    expect(getRequest(fetch, 0).url).toBe(`${BASE_URL}/MEDIA`)
    expect(getRequest(fetch, 1).url).toBe(info.url)
    expect(getRequest(fetch, 1).headers.get('authorization')).toBe('Bearer TOKEN')
  })

  it('does not send the token to a URL without HTTPS', async () => {
    const fetch = mockFetch(json({ ...info, url: 'http://example.com' }))
    const result = await makeClient(fetch).media.download('MEDIA')
    expect(result._unsafeUnwrapErr().code).toBe('INVALID_RESPONSE')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('returns the error when the download fails', async () => {
    const fetch = mockFetch(json(info), new Response('', { status: 404 }))
    const result = await makeClient(fetch).media.download('MEDIA')
    expect(result._unsafeUnwrapErr()).toMatchObject({ code: 'API_ERROR', status: 404 })
  })

  it('deletes a file', async () => {
    const fetch = mockFetch(json({ success: true }))
    const result = await makeClient(fetch).media.delete('MEDIA')
    expect(result.isOk()).toBe(true)
    expect(getRequest(fetch)).toMatchObject({ method: 'DELETE', url: `${BASE_URL}/MEDIA` })
  })
})

describe('templates', () => {
  const cursors = { after: 'AFTER', before: 'BEFORE' }

  it('lists one page with the requested fields', async () => {
    const fetch = mockFetch(
      json({ data: [{ id: '1', name: 'a' }], paging: { cursors, next: 'https://example.com' } })
    )
    const result = await makeClient(fetch).templates.list({
      after: 'X',
      fields: ['name', 'status'],
      limit: 2
    })

    expect(result._unsafeUnwrap()).toEqual({ after: 'AFTER', templates: [{ id: '1', name: 'a' }] })
    expect(getRequest(fetch).url).toBe(
      `${BASE_URL}/WABA_ID/message_templates?after=X&fields=name%2Cstatus&limit=2`
    )
  })

  it('has no cursors on the only page', async () => {
    const fetch = mockFetch(json({ data: [], paging: { cursors } }))
    const result = await makeClient(fetch).templates.list()
    expect(result._unsafeUnwrap()).toEqual({ templates: [] })
  })

  it('creates a template', async () => {
    const created = { category: 'UTILITY', id: '1', status: 'PENDING' }
    const template = {
      category: 'UTILITY' as const,
      components: [{ text: 'Hi', type: 'BODY' as const }],
      language: 'es',
      name: 'welcome'
    }
    const fetch = mockFetch(json(created), metaError(100))
    const { templates } = makeClient(fetch)

    expect((await templates.create(template))._unsafeUnwrap()).toEqual(created)
    expect(getRequest(fetch)).toMatchObject({
      body: template,
      method: 'POST',
      url: `${BASE_URL}/WABA_ID/message_templates`
    })
    expect((await templates.create(template))._unsafeUnwrapErr()).toMatchObject({
      category: 'invalid_request'
    })
  })
})
