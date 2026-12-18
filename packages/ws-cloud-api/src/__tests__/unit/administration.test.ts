import { describe, expect, it } from 'vite-plus/test'

import type { WhatsAppClient } from '@/client'
import type { AsyncResult } from '@/index'

import { schemas } from '@/schemas/arktype'

import { BASE_URL, getRequest, json, makeClient, metaError, mockFetch } from '../helpers'

const callback = { callbackUrl: 'https://example.com/webhook', verifyToken: 'VERIFY' }
const override = { override_callback_uri: 'https://example.com/webhook', verify_token: 'VERIFY' }

type Command = [
  name: string,
  run: (client: WhatsAppClient) => AsyncResult<unknown>,
  method: string,
  path: string,
  body?: object
]

const commands: Command[] = [
  [
    'flows.update',
    async ({ flows }) =>
      flows.update('F', {
        applicationId: 'A',
        categories: ['OTHER'],
        endpointUri: 'https://example.com/',
        name: 'N'
      }),
    'POST',
    '/F',
    { application_id: 'A', categories: ['OTHER'], endpoint_uri: 'https://example.com/', name: 'N' }
  ],
  ['flows.publish', async ({ flows }) => flows.publish('F'), 'POST', '/F/publish'],
  ['flows.deprecate', async ({ flows }) => flows.deprecate('F'), 'POST', '/F/deprecate'],
  ['flows.delete', async ({ flows }) => flows.delete('F'), 'DELETE', '/F'],
  [
    'phoneNumbers.requestCode',
    async ({ phoneNumbers }) => phoneNumbers.requestCode({ language: 'es', method: 'SMS' }),
    'POST',
    '/PHONE_ID/request_code',
    { code_method: 'SMS', language: 'es' }
  ],
  [
    'phoneNumbers.verifyCode',
    async ({ phoneNumbers }) => phoneNumbers.verifyCode('000000'),
    'POST',
    '/PHONE_ID/verify_code',
    { code: '000000' }
  ],
  [
    'phoneNumbers.register',
    async ({ phoneNumbers }) =>
      phoneNumbers.register({ dataLocalizationRegion: 'CH', pin: '000000' }),
    'POST',
    '/PHONE_ID/register',
    { data_localization_region: 'CH', messaging_product: 'whatsapp', pin: '000000' }
  ],
  [
    'phoneNumbers.deregister',
    async ({ phoneNumbers }) => phoneNumbers.deregister(),
    'POST',
    '/PHONE_ID/deregister'
  ],
  [
    'phoneNumbers.setPin',
    async ({ phoneNumbers }) => phoneNumbers.setPin('000000'),
    'POST',
    '/PHONE_ID',
    { pin: '000000' }
  ],
  [
    'phoneNumbers.updateDisplayName',
    async ({ phoneNumbers }) => phoneNumbers.updateDisplayName('N'),
    'POST',
    '/PHONE_ID',
    { new_display_name: 'N' }
  ],
  [
    'phoneNumbers.updateSettings',
    async ({ phoneNumbers }) =>
      phoneNumbers.updateSettings({ user_identity_change: { enable_identity_key_check: true } }),
    'POST',
    '/PHONE_ID/settings',
    { user_identity_change: { enable_identity_key_check: true } }
  ],
  [
    'profile.update',
    async ({ profile }) => profile.update({ about: 'A', websites: ['https://example.com'] }),
    'POST',
    '/PHONE_ID/whatsapp_business_profile',
    { about: 'A', messaging_product: 'whatsapp', websites: ['https://example.com'] }
  ],
  [
    'qrCodes.delete',
    async ({ qrCodes }) => qrCodes.delete('Q'),
    'DELETE',
    '/PHONE_ID/message_qrdls/Q'
  ],
  [
    'webhooks.subscribe',
    async ({ webhooks }) => webhooks.subscribe(),
    'POST',
    '/WABA_ID/subscribed_apps'
  ],
  [
    'webhooks.subscribe with another URL',
    async ({ webhooks }) => webhooks.subscribe(callback),
    'POST',
    '/WABA_ID/subscribed_apps',
    override
  ],
  [
    'webhooks.unsubscribe',
    async ({ webhooks }) => webhooks.unsubscribe(),
    'DELETE',
    '/WABA_ID/subscribed_apps'
  ],
  [
    'webhooks.setPhoneNumberCallback',
    async ({ webhooks }) => webhooks.setPhoneNumberCallback(callback),
    'POST',
    '/PHONE_ID',
    { webhook_configuration: override }
  ],
  [
    'webhooks.removePhoneNumberCallback',
    async ({ webhooks }) => webhooks.removePhoneNumberCallback(),
    'POST',
    '/PHONE_ID',
    { webhook_configuration: { override_callback_uri: '' } }
  ]
]

describe.each(commands)('%s', (_name, run, method, path, body) => {
  it('sends the request', async () => {
    const fetch = mockFetch(json({ success: true }))
    const result = await run(makeClient(fetch, { schemas }))

    expect(result._unsafeUnwrap()).toBeUndefined()
    expect(getRequest(fetch)).toMatchObject({ method, url: `${BASE_URL}${path}` })
    expect(getRequest(fetch).body).toEqual(body)
  })

  it('fails when Meta answers that it did not work', async () => {
    const fetch = mockFetch(json({ success: false }))
    const result = await run(makeClient(fetch))
    expect(result._unsafeUnwrapErr().code).toBe('INVALID_RESPONSE')
  })
})

type List = [
  name: string,
  run: (client: WhatsAppClient) => AsyncResult<unknown[]>,
  path: string,
  first: object,
  second: object,
  expected: object[]
]

const lists: List[] = [
  [
    'flows.listAll',
    async ({ flows }) => flows.listAll({ fields: ['name'] }),
    '/WABA_ID/flows?fields=name&limit=100',
    { id: '1', name: 'A' },
    { id: '2', name: 'B' },
    [
      { id: '1', name: 'A' },
      { id: '2', name: 'B' }
    ]
  ],
  [
    'phoneNumbers.listAll',
    async ({ phoneNumbers }) => phoneNumbers.listAll({ fields: ['status'] }),
    '/WABA_ID/phone_numbers?fields=status&limit=100',
    { id: '1', status: 'CONNECTED' },
    { id: '2', status: 'PENDING' },
    [
      { id: '1', status: 'CONNECTED' },
      { id: '2', status: 'PENDING' }
    ]
  ],
  [
    'blockedUsers.listAll',
    async ({ blockedUsers }) => blockedUsers.listAll(),
    '/PHONE_ID/block_users?limit=100',
    { messaging_product: 'whatsapp', wa_id: '1555' },
    { messaging_product: 'whatsapp', user_id: 'US.1' },
    [{ waId: '1555' }, { userId: 'US.1' }]
  ],
  [
    'qrCodes.listAll',
    async ({ qrCodes }) => qrCodes.listAll(),
    '/PHONE_ID/message_qrdls?limit=25',
    { code: 'A', deep_link_url: 'https://wa.me/message/A', prefilled_message: 'M' },
    { code: 'B' },
    [{ code: 'A', link: 'https://wa.me/message/A', message: 'M' }, { code: 'B' }]
  ]
]

describe.each(lists)('%s', (_name, run, path, first, second, expected) => {
  it('returns the items of all the pages', async () => {
    const fetch = mockFetch(
      json({ data: [first], paging: { cursors: { after: 'NEXT' }, next: 'https://example.com' } }),
      json({ data: [second], paging: { cursors: { after: 'LAST' } } })
    )
    const result = await run(makeClient(fetch))

    expect(result._unsafeUnwrap()).toEqual(expected)
    expect(getRequest(fetch)).toMatchObject({ method: 'GET', url: `${BASE_URL}${path}` })
    expect(new URL(getRequest(fetch, 1).url).searchParams.get('after')).toBe('NEXT')
  })

  it('fails when Meta does not return a list', async () => {
    const result = await run(makeClient(mockFetch(json({}))))
    expect(result._unsafeUnwrapErr().code).toBe('INVALID_RESPONSE')
  })
})

describe('flows', () => {
  const validationError = { error: 'E', error_type: 'T', message: 'M' }

  it('creates a Flow and returns the errors of its JSON', async () => {
    const fetch = mockFetch(json({ id: 'F', success: true, validation_errors: [validationError] }))
    const result = await makeClient(fetch, { schemas }).flows.create({
      categories: ['SURVEY'],
      cloneFlowId: 'C',
      endpointUri: 'https://example.com/',
      json: { version: '7.0' },
      name: 'N',
      publish: true
    })

    expect(result._unsafeUnwrap()).toEqual({ flowId: 'F', validationErrors: [validationError] })
    expect(getRequest(fetch)).toMatchObject({ method: 'POST', url: `${BASE_URL}/WABA_ID/flows` })
    expect(getRequest(fetch).body).toEqual({
      categories: ['SURVEY'],
      clone_flow_id: 'C',
      endpoint_uri: 'https://example.com/',
      flow_json: '{"version":"7.0"}',
      name: 'N',
      publish: true
    })
  })

  it('fails when Meta does not return the ID of the new Flow', async () => {
    const { flows } = makeClient(mockFetch(json({ success: true })))
    const result = await flows.create({ categories: ['OTHER'], name: 'N' })
    expect(result._unsafeUnwrapErr().code).toBe('INVALID_RESPONSE')
  })

  it('gets the requested fields', async () => {
    const fetch = mockFetch(json({ id: 'F', status: 'DRAFT' }))
    const result = await makeClient(fetch).flows.get('F', { fields: ['status'] })
    expect(result._unsafeUnwrap().status).toBe('DRAFT')
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/F?fields=status`)
  })

  it('uploads the JSON as a file', async () => {
    const fetch = mockFetch(json({ success: true, validation_errors: [validationError] }))
    const result = await makeClient(fetch).flows.updateJson('F', { version: '7.0' })

    expect(result._unsafeUnwrap()).toEqual({ validationErrors: [validationError] })
    const { body, headers, method, url } = getRequest(fetch)
    expect({ method, url }).toEqual({ method: 'POST', url: `${BASE_URL}/F/assets` })
    expect(headers.has('Content-Type')).toBe(false)
    if (!(body instanceof FormData)) {
      throw new Error('Expected a form')
    }
    const file = body.get('file')
    if (!(file instanceof File)) {
      throw new Error('Expected a file')
    }
    expect(body.get('name')).toBe('flow.json')
    expect(body.get('asset_type')).toBe('FLOW_JSON')
    expect(file.type).toBe('application/json')
    expect(await file.text()).toBe('{"version":"7.0"}')
  })

  const assets = {
    data: [{ asset_type: 'FLOW_JSON', download_url: 'https://files.example.com/f', name: 'f' }]
  }

  it('downloads the JSON without sending the token to the file server', async () => {
    const fetch = mockFetch(json(assets), json({ version: '7.0' }))
    const result = await makeClient(fetch).flows.getJson('F')

    expect(result._unsafeUnwrap()).toEqual({ version: '7.0' })
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/F/assets`)
    expect(getRequest(fetch, 1).url).toBe('https://files.example.com/f')
    expect(getRequest(fetch, 1).headers.has('Authorization')).toBe(false)
  })

  it.each([
    ['there is no file', [json({ data: [] })]],
    ['the file is not JSON', [json(assets), new Response('<html>')]]
  ])('fails when %s', async (_name, responses) => {
    const result = await makeClient(mockFetch(...responses)).flows.getJson('F')
    expect(result._unsafeUnwrapErr().code).toBe('INVALID_RESPONSE')
  })

  it('sets the public key as a form', async () => {
    const fetch = mockFetch(json({ success: true }))
    const result = await makeClient(fetch).flows.setPublicKey('PUBLIC+KEY\n')

    expect(result.isOk()).toBe(true)
    const { body, headers, method, url } = getRequest(fetch)
    expect({ method, url }).toEqual({
      method: 'POST',
      url: `${BASE_URL}/PHONE_ID/whatsapp_business_encryption`
    })
    expect(headers.has('Content-Type')).toBe(false)
    expect(body).toBeInstanceOf(URLSearchParams)
    expect(String(body)).toBe('business_public_key=PUBLIC%2BKEY%0A')
  })

  it('gets the public key', async () => {
    const fetch = mockFetch(
      json({ business_public_key: 'KEY', business_public_key_signature_status: 'VALID' })
    )
    const result = await makeClient(fetch).flows.getPublicKey()
    expect(result._unsafeUnwrap()).toEqual({ publicKey: 'KEY', signatureStatus: 'VALID' })
  })
})

describe('phoneNumbers', () => {
  it('gets the phone number of the client', async () => {
    const fetch = mockFetch(json({ id: 'OTHER', status: 'CONNECTED' }))
    const result = await makeClient(fetch)
      .phone('OTHER')
      .phoneNumbers.get({ fields: ['status'] })
    expect(result._unsafeUnwrap()).toEqual({ id: 'OTHER', status: 'CONNECTED' })
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/OTHER?fields=status`)
  })

  it('gets the settings', async () => {
    const settings = { storage_configuration: { status: 'default' } }
    const fetch = mockFetch(json(settings))
    const result = await makeClient(fetch).phoneNumbers.getSettings()
    expect(result._unsafeUnwrap()).toEqual(settings)
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/PHONE_ID/settings`)
  })
})

describe('profile', () => {
  it('gets the profile', async () => {
    const fetch = mockFetch(json({ data: [{ about: 'A', messaging_product: 'whatsapp' }] }))
    const result = await makeClient(fetch).profile.get()
    expect(result._unsafeUnwrap()).toMatchObject({ about: 'A' })
    expect(new URL(getRequest(fetch).url).searchParams.get('fields')).toBe(
      'about,address,description,email,profile_picture_url,websites,vertical'
    )
  })

  it('fails when there is no profile in the response', async () => {
    const result = await makeClient(mockFetch(json({ data: [] }))).profile.get()
    expect(result._unsafeUnwrapErr().code).toBe('INVALID_RESPONSE')
  })
})

describe('blockedUsers', () => {
  const users = [{ phone: '1555' }, { userId: 'US.1' }]
  const partial = {
    block_users: {
      added_users: [{ input: '1555', wa_id: '1555' }],
      failed_users: [{ errors: [{ code: 131_047, message: 'M' }], input: 'US.1', user_id: 'US.1' }]
    },
    error: { code: 139_100, message: 'Failed to block some users' },
    messaging_product: 'whatsapp'
  }

  it.each([200, 400])('returns who was blocked and who was not, with status %i', async (status) => {
    const fetch = mockFetch(json(partial, status))
    const result = await makeClient(fetch).blockedUsers.block(users)

    expect(result._unsafeUnwrap()).toMatchObject({
      failed: [{ errors: [{ category: 'window_closed', metaCode: 131_047 }], input: 'US.1' }],
      succeeded: [{ input: '1555', waId: '1555' }]
    })
    expect(getRequest(fetch)).toMatchObject({
      body: { block_users: [{ user: '1555' }, { user_id: 'US.1' }], messaging_product: 'whatsapp' },
      method: 'POST',
      url: `${BASE_URL}/PHONE_ID/block_users`
    })
  })

  it('unblocks users', async () => {
    const fetch = mockFetch(
      json({ block_users: { removed_users: [{ input: 'US.1', user_id: 'US.1' }] } })
    )
    const result = await makeClient(fetch).blockedUsers.unblock([{ userId: 'US.1' }])
    expect(result._unsafeUnwrap()).toEqual({
      failed: [],
      succeeded: [{ input: 'US.1', userId: 'US.1' }]
    })
    expect(getRequest(fetch).method).toBe('DELETE')
  })

  it('keeps the error when no user has a result', async () => {
    const result = await makeClient(mockFetch(metaError(139_101))).blockedUsers.block(users)
    expect(result._unsafeUnwrapErr()).toMatchObject({ code: 'API_ERROR', metaCode: 139_101 })
  })
})

describe('qrCodes', () => {
  const raw = {
    code: 'Q',
    deep_link_url: 'https://wa.me/message/Q',
    prefilled_message: 'M',
    qr_image_url: 'https://example.com/q'
  }
  const qrCode = {
    code: 'Q',
    imageUrl: 'https://example.com/q',
    link: 'https://wa.me/message/Q',
    message: 'M'
  }

  it('creates a QR code with an image', async () => {
    const fetch = mockFetch(json(raw))
    const result = await makeClient(fetch, { schemas }).qrCodes.create({
      image: 'SVG',
      message: 'M'
    })
    expect(result._unsafeUnwrap()).toEqual(qrCode)
    expect(getRequest(fetch)).toMatchObject({
      method: 'POST',
      url: `${BASE_URL}/PHONE_ID/message_qrdls`
    })
    expect(getRequest(fetch).body).toEqual({ generate_qr_image: 'SVG', prefilled_message: 'M' })
  })

  it('updates the message of a QR code', async () => {
    const fetch = mockFetch(json(raw))
    await makeClient(fetch, { schemas }).qrCodes.update('Q', 'M')
    expect(getRequest(fetch).body).toEqual({ code: 'Q', prefilled_message: 'M' })
  })

  it('gets one QR code', async () => {
    const fetch = mockFetch(json({ data: [raw] }), json({ data: [] }))
    const { qrCodes } = makeClient(fetch)
    expect((await qrCodes.get('Q'))._unsafeUnwrap()).toEqual(qrCode)
    expect((await qrCodes.get('OTHER'))._unsafeUnwrap()).toBeUndefined()
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/PHONE_ID/message_qrdls/Q`)
  })
})

describe('webhooks', () => {
  it('lists the subscribed apps', async () => {
    const fetch = mockFetch(
      json({
        data: [
          {
            override_callback_uri: 'https://example.com/webhook',
            whatsapp_business_api_data: { id: 'A', link: 'https://example.com', name: 'N' }
          }
        ]
      })
    )
    const result = await makeClient(fetch).webhooks.listApps()
    expect(result._unsafeUnwrap()).toEqual([
      {
        appId: 'A',
        callbackUrl: 'https://example.com/webhook',
        link: 'https://example.com',
        name: 'N'
      }
    ])
    expect(getRequest(fetch)).toMatchObject({
      method: 'GET',
      url: `${BASE_URL}/WABA_ID/subscribed_apps`
    })
  })
})

describe('configuration', () => {
  it('does not call Meta without the ID that the operation needs', async () => {
    const fetch = mockFetch()
    const client = makeClient(fetch, { businessAccountId: undefined, phoneNumberId: undefined })
    const results = [
      await client.flows.list(),
      await client.flows.setPublicKey('KEY'),
      await client.phoneNumbers.list(),
      await client.phoneNumbers.deregister(),
      await client.profile.get(),
      await client.blockedUsers.block([{ phone: '1555' }]),
      await client.qrCodes.list(),
      await client.webhooks.unsubscribe(),
      await client.webhooks.removePhoneNumberCallback()
    ]
    expect(results.map((result) => result._unsafeUnwrapErr().code)).toEqual(
      results.map(() => 'CONFIG_ERROR')
    )
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('arktype preset', () => {
  it('rejects what Meta does not accept', async () => {
    const fetch = mockFetch()
    const { flows, profile, qrCodes } = makeClient(fetch, { schemas })
    const results = [
      await flows.create({ categories: [], name: 'N' }),
      await flows.create({ categories: ['OTHER'], json: '{', name: 'N' }),
      await flows.create({ categories: ['OTHER'], name: 'N', publish: true }),
      await flows.update('F', {}),
      await profile.update({ address: 'a'.repeat(257) }),
      await qrCodes.create({ message: 'a'.repeat(141) })
    ]
    expect(results.map((result) => (result.isErr() ? result.error.code : 'sent'))).toEqual(
      results.map(() => 'VALIDATION_ERROR')
    )
    expect(fetch).not.toHaveBeenCalled()
  })
})
