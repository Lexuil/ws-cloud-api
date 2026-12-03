import { WhatsAppClient } from 'ws-cloud-api'
import { schemas } from 'ws-cloud-api/arktype'

import { runCase } from './run'

const to = process.env.PHONE_NUMBER_RECIPIENT ?? ''
const { messages, templates } = WhatsAppClient.fromEnv({ schemas })

await runCase({
  auth: async () =>
    messages.sendAuthTemplate({ code: '123456', language: 'es', name: 'authentication_code', to }),
  create: async () =>
    templates.create({
      category: 'MARKETING',
      components: [
        {
          example: { body_text: [['Juan']] },
          text: 'Hola {{1}}, esto es una prueba',
          type: 'BODY'
        },
        {
          buttons: [{ text: 'Ver más', type: 'URL', url: 'https://www.google.com' }],
          type: 'BUTTONS'
        }
      ],
      language: 'es',
      name: `test_${Date.now()}`
    }),
  flow: async () =>
    messages.sendTemplate({
      components: [
        {
          index: '0',
          parameters: [{ action: { flow_token: '123456' }, type: 'action' }],
          sub_type: 'flow',
          type: 'button'
        }
      ],
      language: 'es',
      name: 'mental_health_flow_test',
      to
    }),
  image: async () =>
    messages.sendTemplate({
      components: [
        {
          parameters: [
            {
              image: {
                link: 'https://www.google.com/images/branding/googlelogo/1x/googlelogo_color_272x92dp.png'
              },
              type: 'image'
            }
          ],
          type: 'header'
        },
        { parameters: [{ text: 'Joel', type: 'text' }], type: 'body' }
      ],
      language: 'en_US',
      name: 'hello_world_image',
      to
    }),
  list: async () => templates.list(),
  'list-names': async () => templates.list({ fields: ['name'] }),
  'list-pages': async () => {
    const first = await templates.list({ limit: 2 })
    return first.isErr() || first.value.after === undefined
      ? first
      : templates.list({ after: first.value.after, limit: 2 })
  },
  'named-parameters': async () =>
    messages.sendTemplate({
      components: [
        {
          parameters: [
            { parameter_name: 'username', text: 'John', type: 'text' },
            { parameter_name: 'agent', text: 'Michael', type: 'text' }
          ],
          type: 'body'
        }
      ],
      language: 'es',
      name: 'named_parameters_test',
      to
    }),
  text: async () => messages.sendTemplate({ language: 'en_US', name: 'hello_world', to })
})
