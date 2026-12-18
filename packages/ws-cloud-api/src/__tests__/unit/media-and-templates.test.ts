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

  it('filters by status', async () => {
    const fetch = mockFetch(json({ data: [] }))
    await makeClient(fetch).templates.list({ status: 'APPROVED' })
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/WABA_ID/message_templates?status=approved`)
  })

  it('lists the templates of all the pages', async () => {
    const fetch = mockFetch(
      json({ data: [{ id: '1' }], paging: { cursors, next: 'https://example.com' } }),
      json({ data: [{ id: '2' }], paging: { cursors: { after: 'LAST' } } })
    )
    const result = await makeClient(fetch).templates.listAll({ fields: ['name'] })

    expect(result._unsafeUnwrap()).toEqual([{ id: '1' }, { id: '2' }])
    expect(getRequest(fetch, 0).url).toContain('?fields=name&limit=100')
    expect(getRequest(fetch, 1).url).toContain('?after=AFTER&fields=name&limit=100')
  })

  it('does not return part of the templates when a page fails', async () => {
    const fetch = mockFetch(
      json({ data: [{ id: '1' }], paging: { cursors, next: 'https://example.com' } }),
      metaError(190, 401)
    )
    const result = await makeClient(fetch).templates.listAll()
    expect(result._unsafeUnwrapErr()).toMatchObject({ category: 'auth' })
  })

  it('stops when Meta repeats a cursor', async () => {
    const page = { data: [{ id: '1' }], paging: { cursors, next: 'https://example.com' } }
    const fetch = mockFetch(json(page), json(page))
    const result = await makeClient(fetch).templates.listAll()
    expect(result.isOk()).toBe(true)
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('gets and edits a template', async () => {
    const fetch = mockFetch(json({ id: '1', status: 'PAUSED' }), json({ success: true }))
    const { templates } = makeClient(fetch)
    const changes = { components: [{ text: 'Hi', type: 'BODY' as const }] }

    const template = await templates.get('1', { fields: ['status'] })
    expect(template._unsafeUnwrap().status).toBe('PAUSED')
    expect((await templates.edit('1', changes)).isOk()).toBe(true)
    expect(getRequest(fetch, 0).url).toBe(`${BASE_URL}/1?fields=status`)
    expect(getRequest(fetch, 1)).toMatchObject({
      body: changes,
      method: 'POST',
      url: `${BASE_URL}/1`
    })
  })

  it('deletes by ID and by name', async () => {
    const fetch = mockFetch(json({ success: true }), json({ success: true }))
    const { templates } = makeClient(fetch)
    await templates.delete(['1', '2'])
    await templates.deleteByName('welcome')

    const [byId, byName] = [getRequest(fetch, 0), getRequest(fetch, 1)]
    expect([byId.method, byName.method]).toEqual(['DELETE', 'DELETE'])
    expect(Object.fromEntries(new URL(byId.url).searchParams)).toEqual({ hsm_ids: '[1,2]' })
    expect(Object.fromEntries(new URL(byName.url).searchParams)).toEqual({ name: 'welcome' })
  })

  it('returns the analytics', async () => {
    const point = {
      clicked: [{ button_content: 'More', count: 3, type: 'url_button' }],
      cost: [{ type: 'amount_spent', value: 0.01 }],
      delivered: 2,
      end: 1_718_150_400,
      sent: 2,
      start: 1_718_064_000,
      template_id: '1'
    }
    const fetch = mockFetch(json({ data: [{ data_points: [point], granularity: 'DAILY' }] }))
    const result = await makeClient(fetch).templates.getAnalytics({
      end: new Date('2024-06-12'),
      metrics: ['SENT', 'CLICKED'],
      start: '2024-06-11',
      templateIds: ['1', '2']
    })

    expect(result._unsafeUnwrap()).toEqual([
      {
        clicked: [{ buttonText: 'More', count: 3, type: 'url_button' }],
        cost: [{ type: 'amount_spent', value: 0.01 }],
        delivered: 2,
        end: new Date('2024-06-12'),
        raw: point,
        sent: 2,
        start: new Date('2024-06-11'),
        templateId: '1'
      }
    ])
    const url = new URL(getRequest(fetch).url)
    expect(url.pathname).toBe('/v26.0/WABA_ID/template_analytics')
    expect(Object.fromEntries(url.searchParams)).toEqual({
      end: '1718150400',
      granularity: 'DAILY',
      metric_types: 'SENT,CLICKED',
      start: '2024-06-11',
      template_ids: '[1,2]'
    })
  })

  it('enables the analytics', async () => {
    const fetch = mockFetch(json({ id: 'WABA_ID' }))
    const result = await makeClient(fetch).templates.enableAnalytics()
    expect(result.isOk()).toBe(true)
    expect(getRequest(fetch)).toMatchObject({
      method: 'POST',
      url: `${BASE_URL}/WABA_ID?is_enabled_for_insights=true`
    })
  })
})
