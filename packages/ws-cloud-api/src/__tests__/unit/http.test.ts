import { afterEach, describe, expect, it, vi } from 'vite-plus/test'

import { createHttpClient } from '@/core/http'

describe('createHttpClient', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each(['phoneNumberId', 'businessId'] as const)(
    'fails without calling Meta when %s is not configured',
    async (id) => {
      const fetchMock = vi.fn()
      vi.stubGlobal('fetch', fetchMock)
      const http = createHttpClient({
        apiVersion: 'v24.0',
        businessId: undefined,
        phoneNumberId: undefined,
        token: 'TOKEN'
      })

      const result = await http.request({ id, method: 'GET' })

      expect(result.isErr() && result.error).toEqual({
        code: 'HTTP_REQUEST_ERROR',
        data: { reason: `Missing "${id}" in the configuration` }
      })
      expect(fetchMock).not.toHaveBeenCalled()
    }
  )
})
