import { WhatsAppClient } from 'ws-cloud-api'

import { runCase } from './run'

const { tokens } = WhatsAppClient.fromEnv()

await runCase({ inspect: async () => tokens.inspect() })
