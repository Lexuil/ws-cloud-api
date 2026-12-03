import { WhatsAppClient } from 'ws-cloud-api'

import { runCase } from './run'

const { blockedUsers, flows, phoneNumbers, profile, qrCodes, webhooks } = WhatsAppClient.fromEnv()

/** These cases only read data. */
await runCase({
  apps: async () => webhooks.listApps(),
  blocked: async () => blockedUsers.listAll(),
  /** Needs the ID of a Flow as the second argument. */
  'flow-json': async () => flows.getJson(process.argv.at(3) ?? ''),
  flows: async () => flows.listAll({ fields: ['name', 'status', 'json_version'] }),
  number: async () =>
    phoneNumbers.get({
      fields: ['verified_name', 'status', 'quality_rating', 'name_status', 'webhook_configuration']
    }),
  numbers: async () => phoneNumbers.listAll(),
  profile: async () => profile.get(),
  'public-key': async () => flows.getPublicKey(),
  'qr-codes': async () => qrCodes.listAll(),
  settings: async () => phoneNumbers.getSettings()
})
