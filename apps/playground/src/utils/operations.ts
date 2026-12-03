import type { AsyncResult, WhatsAppClient } from 'ws-cloud-api'

/** `write` changes something, and `danger` is hard to undo or stops a service. */
type Risk = 'read' | 'write' | 'danger'

interface Context<Input> {
  client: WhatsAppClient
  input: Input
  /** The phone number to test of the configuration. */
  to: string
  file: File
}

interface Operation {
  name: string
  risk: Risk
  /** What to know before running it. */
  note?: string
  /** Initial value of the editor. Without it, the operation has no input. */
  example?: object
  needsFile: boolean
  needsRecipient: boolean
  run: (context: Context<unknown>) => AsyncResult<unknown>
}

interface OperationDefinition<Input> extends Partial<
  Pick<Operation, 'note' | 'needsFile' | 'needsRecipient'>
> {
  example?: Input & object
  run: (context: Context<Input>) => AsyncResult<unknown>
}

function define<Input = undefined>(
  name: string,
  risk: Risk,
  definition: OperationDefinition<Input>
): Operation {
  return {
    needsFile: false,
    needsRecipient: false,
    ...definition,
    name,
    risk,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- The user writes it on purpose, and Meta checks it.
    run: async (context) => definition.run(context as Context<Input>)
  }
}

type Messages = WhatsAppClient['messages']

/** The input of a message without its recipient, which comes from the configuration. */
type MessageInput<Method extends keyof Messages> = Messages[Method] extends (
  input: infer Input,
  ...rest: never[]
) => unknown
  ? Input extends unknown
    ? Omit<Input, 'to' | 'recipient'>
    : never
  : never

const catalogNote = 'Needs a catalog connected to the account.'
const messageNote = 'Needs the ID of a message that the user sent.'

const groups: { name: string; operations: Operation[] }[] = [
  {
    name: 'Messages',
    operations: [
      define<MessageInput<'sendText'>>('messages.sendText', 'write', {
        example: { text: 'Hello!' },
        needsRecipient: true,
        run: async ({ client, input, to }) => client.messages.sendText({ ...input, to })
      }),
      define<MessageInput<'sendProduct'>>('messages.sendProduct', 'write', {
        example: { catalogId: '', productRetailerId: '', text: 'Our product' },
        needsRecipient: true,
        note: catalogNote,
        run: async ({ client, input, to }) => client.messages.sendProduct({ ...input, to })
      }),
      define<MessageInput<'sendProductList'>>('messages.sendProductList', 'write', {
        example: {
          catalogId: '',
          header: 'Products',
          sections: [{ productRetailerIds: [''], title: 'Section' }],
          text: 'Our products'
        },
        needsRecipient: true,
        note: catalogNote,
        run: async ({ client, input, to }) => client.messages.sendProductList({ ...input, to })
      }),
      define<MessageInput<'sendProductCarousel'>>('messages.sendProductCarousel', 'write', {
        example: { catalogId: '', productRetailerIds: ['', ''], text: 'Our products' },
        needsRecipient: true,
        note: catalogNote,
        run: async ({ client, input, to }) => client.messages.sendProductCarousel({ ...input, to })
      }),
      define<MessageInput<'sendCatalog'>>('messages.sendCatalog', 'write', {
        example: { text: 'Our catalog' },
        needsRecipient: true,
        note: catalogNote,
        run: async ({ client, input, to }) => client.messages.sendCatalog({ ...input, to })
      }),
      define<MessageInput<'requestAddress'>>('messages.requestAddress', 'write', {
        example: { country: 'IN', text: 'Where do we deliver it?' },
        needsRecipient: true,
        note: 'Only for businesses in India and their users in India.',
        run: async ({ client, input, to }) => client.messages.requestAddress({ ...input, to })
      }),
      define<{ messageId: string }>('messages.markAsRead', 'write', {
        example: { messageId: '' },
        note: messageNote,
        run: async ({ client, input }) => client.messages.markAsRead(input.messageId)
      })
    ]
  },
  {
    name: 'Templates',
    operations: [
      define<Parameters<WhatsAppClient['templates']['list']>[0]>('templates.list', 'read', {
        example: { fields: ['name', 'status', 'language'], limit: 10 },
        run: async ({ client, input }) => client.templates.list(input)
      }),
      define<Parameters<WhatsAppClient['templates']['create']>[0]>('templates.create', 'write', {
        example: {
          category: 'UTILITY',
          components: [{ text: 'This is a test.', type: 'BODY' }],
          language: 'en_US',
          name: 'playground_test'
        },
        note: 'Meta reviews the template.',
        run: async ({ client, input }) => client.templates.create(input)
      }),
      define<{ templateId: string; changes: Parameters<WhatsAppClient['templates']['edit']>[1] }>(
        'templates.edit',
        'write',
        {
          example: {
            changes: { components: [{ text: 'This is another test.', type: 'BODY' }] },
            templateId: ''
          },
          note: 'The components replace all the existing ones. Meta reviews the template again.',
          run: async ({ client, input }) => client.templates.edit(input.templateId, input.changes)
        }
      ),
      define<{ templateIds: string[] }>('templates.delete', 'danger', {
        example: { templateIds: [''] },
        note: 'The name of an approved template cannot be used again for 30 days.',
        run: async ({ client, input }) => client.templates.delete(input.templateIds)
      })
    ]
  },
  {
    name: 'Flows',
    operations: [
      define<Parameters<WhatsAppClient['flows']['list']>[0]>('flows.list', 'read', {
        example: { fields: ['name', 'status', 'json_version'], limit: 10 },
        run: async ({ client, input }) => client.flows.list(input)
      }),
      define<{ flowId: string }>('flows.get', 'read', {
        example: { flowId: '' },
        run: async ({ client, input }) =>
          client.flows.get(input.flowId, {
            fields: ['name', 'status', 'validation_errors', 'preview', 'health_status']
          })
      }),
      define<{ flowId: string }>('flows.getJson', 'read', {
        example: { flowId: '' },
        note: 'If it fails with NETWORK_ERROR, the file server does not allow browsers. Use "smoke:admin flow-json".',
        run: async ({ client, input }) => client.flows.getJson(input.flowId)
      }),
      define<Parameters<WhatsAppClient['flows']['create']>[0]>('flows.create', 'write', {
        example: { categories: ['OTHER'], name: 'Playground test' },
        note: 'Creates a draft, which can be deleted.',
        run: async ({ client, input }) => client.flows.create(input)
      }),
      define<{ flowId: string; changes: Parameters<WhatsAppClient['flows']['update']>[1] }>(
        'flows.update',
        'write',
        {
          example: { changes: { name: 'Playground test 2' }, flowId: '' },
          run: async ({ client, input }) => client.flows.update(input.flowId, input.changes)
        }
      ),
      define<{ flowId: string; json: Record<string, unknown> }>('flows.updateJson', 'write', {
        example: {
          flowId: '',
          json: {
            screens: [
              {
                id: 'WELCOME',
                layout: {
                  children: [
                    { text: 'Hello', type: 'TextHeading' },
                    {
                      label: 'Finish',
                      'on-click-action': { name: 'complete', payload: {} },
                      type: 'Footer'
                    }
                  ],
                  type: 'SingleColumnLayout'
                },
                terminal: true,
                title: 'Welcome'
              }
            ],
            version: '7.3'
          }
        },
        note: 'Replaces the content of the Flow. Check the validation errors in the result.',
        run: async ({ client, input }) => client.flows.updateJson(input.flowId, input.json)
      }),
      define<{ flowId: string }>('flows.publish', 'danger', {
        example: { flowId: '' },
        note: 'A published Flow cannot be deleted, only deprecated.',
        run: async ({ client, input }) => client.flows.publish(input.flowId)
      }),
      define<{ flowId: string }>('flows.deprecate', 'danger', {
        example: { flowId: '' },
        note: 'The Flow can no longer be sent or opened.',
        run: async ({ client, input }) => client.flows.deprecate(input.flowId)
      }),
      define<{ flowId: string }>('flows.delete', 'danger', {
        example: { flowId: '' },
        note: 'Only for drafts.',
        run: async ({ client, input }) => client.flows.delete(input.flowId)
      }),
      define('flows.getPublicKey', 'read', {
        run: async ({ client }) => client.flows.getPublicKey()
      }),
      define<{ publicKey: string }>('flows.setPublicKey', 'danger', {
        example: { publicKey: '-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----' },
        note: 'Endpoints that use the private key of the previous one stop working.',
        run: async ({ client, input }) => client.flows.setPublicKey(input.publicKey)
      })
    ]
  },
  {
    name: 'Phone numbers',
    operations: [
      define('phoneNumbers.list', 'read', {
        run: async ({ client }) => client.phoneNumbers.list()
      }),
      define<Parameters<WhatsAppClient['phoneNumbers']['get']>[0]>('phoneNumbers.get', 'read', {
        example: {
          fields: ['verified_name', 'status', 'quality_rating', 'name_status', 'new_name_status']
        },
        run: async ({ client, input }) => client.phoneNumbers.get(input)
      }),
      define<Parameters<WhatsAppClient['phoneNumbers']['requestCode']>[0]>(
        'phoneNumbers.requestCode',
        'write',
        {
          example: { language: 'en_US', method: 'SMS' },
          note: 'Fails when the phone number is already verified.',
          run: async ({ client, input }) => client.phoneNumbers.requestCode(input)
        }
      ),
      define<{ code: string }>('phoneNumbers.verifyCode', 'write', {
        example: { code: '' },
        run: async ({ client, input }) => client.phoneNumbers.verifyCode(input.code)
      }),
      define<Parameters<WhatsAppClient['phoneNumbers']['register']>[0]>(
        'phoneNumbers.register',
        'danger',
        {
          example: { pin: '' },
          note: 'Meta allows 10 attempts every 72 hours. If the number has no PIN, this one is set.',
          run: async ({ client, input }) => client.phoneNumbers.register(input)
        }
      ),
      define('phoneNumbers.deregister', 'danger', {
        note: 'The phone number stops sending and receiving messages until it is registered again.',
        run: async ({ client }) => client.phoneNumbers.deregister()
      }),
      define<{ pin: string }>('phoneNumbers.setPin', 'danger', {
        example: { pin: '' },
        note: 'Keep the PIN: Meta asks for it to register the number again.',
        run: async ({ client, input }) => client.phoneNumbers.setPin(input.pin)
      }),
      define<{ name: string }>('phoneNumbers.updateDisplayName', 'danger', {
        example: { name: '' },
        note: 'Meta reviews the name, and allows 10 changes in 30 days.',
        run: async ({ client, input }) => client.phoneNumbers.updateDisplayName(input.name)
      }),
      define('phoneNumbers.getSettings', 'read', {
        run: async ({ client }) => client.phoneNumbers.getSettings()
      }),
      define<Parameters<WhatsAppClient['phoneNumbers']['updateSettings']>[0]>(
        'phoneNumbers.updateSettings',
        'write',
        {
          example: { user_identity_change: { enable_identity_key_check: true } },
          note: 'Meta accepts one setting in each request.',
          run: async ({ client, input }) => client.phoneNumbers.updateSettings(input)
        }
      )
    ]
  },
  {
    name: 'Business profile',
    operations: [
      define('profile.get', 'read', { run: async ({ client }) => client.profile.get() }),
      define<Parameters<WhatsAppClient['profile']['update']>[0]>('profile.update', 'write', {
        example: { about: '' },
        note: 'Users see the change. Only the fields that are present change.',
        run: async ({ client, input }) => client.profile.update(input)
      })
    ]
  },
  {
    name: 'Blocked users',
    operations: [
      define('blockedUsers.list', 'read', {
        run: async ({ client }) => client.blockedUsers.list()
      }),
      define('blockedUsers.block', 'write', {
        needsRecipient: true,
        note: 'Blocks the phone number to test. It must have written to you in the last 24 hours.',
        run: async ({ client, to }) => client.blockedUsers.block([{ phone: to }])
      }),
      define('blockedUsers.unblock', 'write', {
        needsRecipient: true,
        note: 'Unblocks the phone number to test.',
        run: async ({ client, to }) => client.blockedUsers.unblock([{ phone: to }])
      })
    ]
  },
  {
    name: 'QR codes',
    operations: [
      define('qrCodes.list', 'read', { run: async ({ client }) => client.qrCodes.list() }),
      define<Parameters<WhatsAppClient['qrCodes']['create']>[0]>('qrCodes.create', 'write', {
        example: { image: 'SVG', message: 'Hello!' },
        run: async ({ client, input }) => client.qrCodes.create(input)
      }),
      define<{ code: string; message: string }>('qrCodes.update', 'write', {
        example: { code: '', message: 'Hello again!' },
        run: async ({ client, input }) => client.qrCodes.update(input.code, input.message)
      }),
      define<{ code: string }>('qrCodes.delete', 'danger', {
        example: { code: '' },
        note: 'The QR code and its link stop working.',
        run: async ({ client, input }) => client.qrCodes.delete(input.code)
      })
    ]
  },
  {
    name: 'Webhooks',
    operations: [
      define('webhooks.listApps', 'read', {
        run: async ({ client }) => client.webhooks.listApps()
      }),
      define<{ callback?: Parameters<WhatsAppClient['webhooks']['subscribe']>[0] }>(
        'webhooks.subscribe',
        'danger',
        {
          example: {},
          note: 'Without a "callback" with "callbackUrl" and "verifyToken", it removes the URL that the account had.',
          run: async ({ client, input }) => client.webhooks.subscribe(input.callback)
        }
      ),
      define('webhooks.unsubscribe', 'danger', {
        note: 'The app of the token stops receiving the webhooks of the account.',
        run: async ({ client }) => client.webhooks.unsubscribe()
      }),
      define<Parameters<WhatsAppClient['webhooks']['setPhoneNumberCallback']>[0]>(
        'webhooks.setPhoneNumberCallback',
        'danger',
        {
          example: { callbackUrl: '', verifyToken: '' },
          note: 'The webhooks of the phone number go to this URL instead of the current one.',
          run: async ({ client, input }) => client.webhooks.setPhoneNumberCallback(input)
        }
      ),
      define('webhooks.removePhoneNumberCallback', 'danger', {
        note: 'The phone number uses the URL of the account or the app again.',
        run: async ({ client }) => client.webhooks.removePhoneNumberCallback()
      })
    ]
  },
  {
    name: 'Media',
    operations: [
      define('media.upload', 'write', {
        needsFile: true,
        run: async ({ client, file }) => client.media.upload({ file })
      }),
      define<{ mediaId: string }>('media.get', 'read', {
        example: { mediaId: '' },
        run: async ({ client, input }) => client.media.get(input.mediaId)
      }),
      define<{ mediaId: string }>('media.download', 'read', {
        example: { mediaId: '' },
        note: 'Shows the details of the file, not its content.',
        run: async ({ client, input }) => {
          const result = await client.media.download(input.mediaId)
          return result.map(({ file, mediaId, mimeType }) => ({
            downloadedBytes: file.size,
            mediaId,
            mimeType
          }))
        }
      }),
      define<{ mediaId: string }>('media.delete', 'danger', {
        example: { mediaId: '' },
        run: async ({ client, input }) => client.media.delete(input.mediaId)
      })
    ]
  }
]

export { groups }
export type { Operation, Risk }
