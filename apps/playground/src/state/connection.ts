import { reactive, watch } from 'vue'

import type { WhatsAppClientOptions } from 'ws-cloud-api'

import type { Data } from '@/lib/data'

import { asData, asText } from '@/lib/data'
import { APP_ID, BUSINESS_ACCOUNT_ID, PHONE_NUMBER_ID } from '@/operations/samples'

interface Connection {
  token: string
  phoneNumberId: string
  businessAccountId: string
}

const STORAGE_KEY = 'ws-cloud-api-playground'

function readSaved(): Data {
  try {
    return asData(JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '{}'))
  } catch {
    return {}
  }
}

const saved = readSaved()
const connection = reactive<Connection>({
  businessAccountId: asText(saved['businessAccountId']) ?? '',
  phoneNumberId: asText(saved['phoneNumberId']) ?? '',
  token: asText(saved['token']) ?? ''
})

/**
 * `isLive` calls the real API. It is always off when the page loads, so nothing real is sent by
 * accident.
 */
const settings = reactive({
  isLive: false,
  isRemembered: Object.keys(saved).length > 0,
  isValidated: true
})

// The credentials stay in memory unless the user asks to keep them, and never after closing the tab.
watch(
  [connection, () => settings.isRemembered],
  () => {
    try {
      if (settings.isRemembered) {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(connection))
      } else {
        sessionStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // The browser can block the storage.
    }
  },
  { deep: true }
)

const simulatedOptions = {
  businessAccountId: BUSINESS_ACCOUNT_ID,
  phoneNumberId: PHONE_NUMBER_ID,
  token: 'SIMULATED_TOKEN'
}

/** Only the tokens use the secret. With it, the library would sign all the requests. */
const simulatedApp = { appId: APP_ID, appSecret: 'SIMULATED_SECRET' }

function getLiveOptions(): WhatsAppClientOptions {
  return { ...connection }
}

/** The IDs of the user, with placeholders for the ones that are missing. */
function getDraftOptions(): WhatsAppClientOptions {
  return settings.isLive
    ? {
        businessAccountId: connection.businessAccountId || 'BUSINESS_ACCOUNT_ID',
        phoneNumberId: connection.phoneNumberId || 'PHONE_NUMBER_ID',
        token: 'DRAFT_TOKEN'
      }
    : simulatedOptions
}

export { connection, getDraftOptions, getLiveOptions, settings, simulatedApp, simulatedOptions }
