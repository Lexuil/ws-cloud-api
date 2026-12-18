import { describe, expect, it } from 'vite-plus/test'

import { schemas } from '@/schemas/arktype'

import { BASE_URL, getRequest, json, makeClient, mockFetch, SENT } from '../helpers'

function getQuery(url: string): Record<string, string> {
  return Object.fromEntries(new URL(url).searchParams)
}

describe('account', () => {
  it('gets the requested fields of the account', async () => {
    const account = {
      health_status: { can_send_message: 'LIMITED', entities: [] },
      id: 'WABA_ID',
      name: 'N'
    }
    const fetch = mockFetch(json(account))
    const result = await makeClient(fetch).account.get({ fields: ['name', 'health_status'] })

    expect(result._unsafeUnwrap()).toEqual(account)
    expect(getRequest(fetch)).toMatchObject({
      method: 'GET',
      url: `${BASE_URL}/WABA_ID?fields=name%2Chealth_status`
    })
  })

  it('fails without the ID of the account', async () => {
    const result = await makeClient(mockFetch(), { businessAccountId: undefined }).account.get()
    expect(result._unsafeUnwrapErr().code).toBe('CONFIG_ERROR')
  })

  describe('getPricingAnalytics', () => {
    const start = new Date('2026-06-01T00:00:00Z')
    const end = new Date('2026-06-02T00:00:00Z')

    it('writes the arguments of the field and reads the data points', async () => {
      const fetch = mockFetch(
        json({
          id: 'WABA_ID',
          pricing_analytics: {
            data: [
              {
                data_points: [
                  {
                    cost: 4.6,
                    country: 'CO',
                    end: 1_780_358_400,
                    pricing_category: 'AUTHENTICATION',
                    pricing_type: 'REGULAR',
                    start: 1_780_272_000,
                    tier: '0:750000',
                    volume: 2
                  },
                  { pricing_type: 'FREE_CUSTOMER_SERVICE', volume: '3' }
                ]
              }
            ]
          }
        })
      )
      const result = await makeClient(fetch).account.getPricingAnalytics({
        countryCodes: ['CO', 'US'],
        dimensions: ['COUNTRY', 'PRICING_TYPE'],
        end,
        granularity: 'DAILY',
        metrics: [],
        start
      })

      expect(result._unsafeUnwrap()).toEqual([
        {
          cost: 4.6,
          country: 'CO',
          end: new Date(1_780_358_400_000),
          pricingCategory: 'AUTHENTICATION',
          pricingType: 'REGULAR',
          start: new Date(1_780_272_000_000),
          tier: '0:750000',
          volume: 2
        },
        { pricingType: 'FREE_CUSTOMER_SERVICE', volume: 3 }
      ])
      const { method, url } = getRequest(fetch)
      expect(method).toBe('GET')
      expect(url.startsWith(`${BASE_URL}/WABA_ID?`)).toBe(true)
      expect(getQuery(url)).toEqual({
        fields:
          'pricing_analytics.start(1780272000).end(1780358400).granularity(DAILY)' +
          '.country_codes(CO,US).dimensions(COUNTRY,PRICING_TYPE)'
      })
    })

    it('returns no data points when the field is missing', async () => {
      const fetch = mockFetch(json({ id: 'WABA_ID' }))
      const result = await makeClient(fetch).account.getPricingAnalytics({
        end,
        granularity: 'MONTHLY',
        start
      })
      expect(result._unsafeUnwrap()).toEqual([])
    })

    it('fails when the field has no list', async () => {
      const fetch = mockFetch(json({ pricing_analytics: {} }))
      const result = await makeClient(fetch).account.getPricingAnalytics({
        end,
        granularity: 'MONTHLY',
        start
      })
      expect(result._unsafeUnwrapErr().code).toBe('INVALID_RESPONSE')
    })
  })
})

describe('phoneNumbers automation', () => {
  const automation = {
    commands: [{ command_description: 'Book flight tickets', command_name: 'tickets' }],
    prompts: ['Book a flight']
  }

  it('gets the configuration', async () => {
    const fetch = mockFetch(json({ conversational_automation: automation, id: 'PHONE_ID' }))
    const result = await makeClient(fetch).phoneNumbers.getAutomation()

    expect(result._unsafeUnwrap()).toEqual(automation)
    expect(getRequest(fetch).url).toBe(`${BASE_URL}/PHONE_ID?fields=conversational_automation`)
  })

  it('returns an empty configuration when there is none', async () => {
    const result = await makeClient(
      mockFetch(json({ id: 'PHONE_ID' }))
    ).phoneNumbers.getAutomation()
    expect(result._unsafeUnwrap()).toEqual({})
  })

  it('updates the configuration', async () => {
    const fetch = mockFetch(json({ success: true }))
    const result = await makeClient(fetch, { schemas }).phoneNumbers.updateAutomation({
      ...automation,
      enable_welcome_message: true
    })

    expect(result.isOk()).toBe(true)
    expect(getRequest(fetch)).toMatchObject({
      body: { ...automation, enable_welcome_message: true },
      method: 'POST',
      url: `${BASE_URL}/PHONE_ID/conversational_automation`
    })
  })

  it.each([
    ['too many prompts', { prompts: ['1', '2', '3', '4', '5'] }],
    ['a long prompt', { prompts: ['x'.repeat(81)] }],
    [
      'repeated commands',
      {
        commands: [
          { command_description: 'A', command_name: 'a' },
          { command_description: 'B', command_name: 'a' }
        ]
      }
    ]
  ])('does not send %s', async (_name, invalid) => {
    const fetch = mockFetch()
    const result = await makeClient(fetch, { schemas }).phoneNumbers.updateAutomation(invalid)

    expect(result._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR')
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('templates', () => {
  it('filters the list by name, category and language', async () => {
    const fetch = mockFetch(json({ data: [] }))
    await makeClient(fetch).templates.list({
      category: 'UTILITY',
      language: 'es',
      name: 'order_update'
    })
    expect(getQuery(getRequest(fetch).url)).toEqual({
      category: 'UTILITY',
      language: 'es',
      name: 'order_update'
    })
  })

  it('searches the library', async () => {
    const template = { category: 'UTILITY', id: '1', language: 'en_US', name: 'delivery_update_1' }
    const fetch = mockFetch(
      json({
        data: [template],
        paging: { cursors: { after: 'NEXT' }, next: 'https://example.com' }
      })
    )
    const result = await makeClient(fetch).templates.searchLibrary({
      industry: 'E_COMMERCE',
      search: 'delivery',
      topic: 'ORDER_MANAGEMENT'
    })

    expect(result._unsafeUnwrap()).toEqual({ after: 'NEXT', templates: [template] })
    const { method, url } = getRequest(fetch)
    expect(method).toBe('GET')
    expect(url.startsWith(`${BASE_URL}/message_template_library?`)).toBe(true)
    expect(getQuery(url)).toEqual({
      industry: 'E_COMMERCE',
      search: 'delivery',
      topic: 'ORDER_MANAGEMENT'
    })
  })

  const libraryTemplate = {
    category: 'UTILITY' as const,
    language: 'en_US',
    library_template_button_inputs: [
      {
        type: 'URL',
        url: {
          base_url: 'https://www.example.com/{{1}}',
          url_suffix_example: 'https://www.example.com/demo'
        }
      }
    ],
    library_template_name: 'delivery_update_1',
    name: 'my_delivery_update'
  }

  it('creates a template from the library', async () => {
    const fetch = mockFetch(json({ category: 'UTILITY', id: 'T', status: 'APPROVED' }))
    const result = await makeClient(fetch, { schemas }).templates.createFromLibrary(libraryTemplate)

    expect(result._unsafeUnwrap()).toEqual({ category: 'UTILITY', id: 'T', status: 'APPROVED' })
    expect(getRequest(fetch)).toMatchObject({
      body: libraryTemplate,
      method: 'POST',
      url: `${BASE_URL}/WABA_ID/message_templates`
    })
  })

  it('does not create a template from the library without its name', async () => {
    const fetch = mockFetch()
    const result = await makeClient(fetch, { schemas }).templates.createFromLibrary({
      ...libraryTemplate,
      library_template_name: ''
    })
    expect(result._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR')
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('messages callbackData', () => {
  it('sends it as biz_opaque_callback_data', async () => {
    const fetch = mockFetch(json(SENT))
    await makeClient(fetch, { schemas }).messages.sendText({
      callbackData: 'order-42',
      text: 'Hi',
      to: '15550000000'
    })
    expect(getRequest(fetch).body).toMatchObject({ biz_opaque_callback_data: 'order-42' })
  })

  it('does not send more than 512 characters', async () => {
    const fetch = mockFetch()
    const result = await makeClient(fetch, { schemas }).messages.sendText({
      callbackData: 'x'.repeat(513),
      text: 'Hi',
      to: '15550000000'
    })
    expect(result._unsafeUnwrapErr().code).toBe('VALIDATION_ERROR')
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('webhooks app subscriptions', () => {
  const appToken = 'Bearer APP_ID|APP_SECRET'

  it('lists the fields with the app token', async () => {
    const fetch = mockFetch(
      json({
        data: [
          {
            active: true,
            callback_url: 'https://example.com/webhook',
            fields: [{ name: 'messages', version: 'v26.0' }, 'flows'],
            object: 'whatsapp_business_account'
          }
        ]
      })
    )
    const result = await makeClient(fetch, {
      appSecret: 'APP_SECRET'
    }).webhooks.listAppSubscriptions()

    expect(result._unsafeUnwrap()).toEqual([
      {
        active: true,
        callbackUrl: 'https://example.com/webhook',
        fields: [{ name: 'messages', version: 'v26.0' }, { name: 'flows' }],
        object: 'whatsapp_business_account'
      }
    ])
    const { headers, url } = getRequest(fetch)
    expect(url).toBe(`${BASE_URL}/APP_ID/subscriptions`)
    expect(headers.get('Authorization')).toBe(appToken)
  })

  it('subscribes the app to some fields', async () => {
    const fetch = mockFetch(json({ success: true }))
    const result = await makeClient(fetch, { appSecret: 'APP_SECRET' }).webhooks.subscribeApp({
      callbackUrl: 'https://example.com/webhook',
      fields: ['messages', 'flows'],
      verifyToken: 'VERIFY'
    })

    expect(result.isOk()).toBe(true)
    const { body, headers, method, url } = getRequest(fetch)
    expect({ method, url }).toEqual({ method: 'POST', url: `${BASE_URL}/APP_ID/subscriptions` })
    expect(headers.get('Authorization')).toBe(appToken)
    expect(body).toEqual({
      callback_url: 'https://example.com/webhook',
      fields: ['messages', 'flows'],
      object: 'whatsapp_business_account',
      verify_token: 'VERIFY'
    })
  })

  it('unsubscribes the app from some fields', async () => {
    const fetch = mockFetch(json({ success: true }))
    await makeClient(fetch, { appSecret: 'APP_SECRET' }).webhooks.unsubscribeApp(['flows'])

    const { method, url } = getRequest(fetch)
    expect(method).toBe('DELETE')
    expect(getQuery(url)).toEqual({ fields: 'flows', object: 'whatsapp_business_account' })
  })

  it('fails without the app secret', async () => {
    const fetch = mockFetch()
    const result = await makeClient(fetch).webhooks.listAppSubscriptions()
    expect(result._unsafeUnwrapErr().code).toBe('CONFIG_ERROR')
    expect(fetch).not.toHaveBeenCalled()
  })
})
