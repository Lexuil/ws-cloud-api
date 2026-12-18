import type { PricingAnalyticsInput } from 'ws-cloud-api'

import type { Field } from './define'

import { withArguments, withInput, withoutInput } from './define'
import { FLOW_ID, MEDIA_ID, USER_ID, USER_PHONE } from './samples'

const TEMPLATE_ID = '1627019861106475'
const PAGE: Field[] = [
  { key: 'limit', kind: 'number', label: 'Items per page', optional: true },
  {
    hint: 'The "after" of the previous page.',
    key: 'after',
    kind: 'text',
    label: 'Cursor',
    mono: true,
    optional: true
  }
]

const templateId: Field = { key: 'templateId', kind: 'text', label: 'Template ID', mono: true }
const flowId: Field = { key: 'flowId', kind: 'text', label: 'Flow ID', lookup: 'flows', mono: true }
const mediaId: Field = { key: 'mediaId', kind: 'text', label: 'Media ID', mono: true }
const qrCode: Field = { key: 'code', kind: 'text', label: 'Code', lookup: 'qrCodes', mono: true }
const pin: Field = { hint: 'Six digits.', key: 'pin', kind: 'text', label: 'PIN', mono: true }

const templateFields = [
  'name',
  'status',
  'language',
  'category',
  'components',
  'quality_score',
  'rejected_reason',
  'parameter_format'
] as const
const templateCategories = ['UTILITY', 'MARKETING', 'AUTHENTICATION'] as const
const flowFields = [
  'name',
  'status',
  'categories',
  'json_version',
  'validation_errors',
  'preview',
  'health_status',
  'endpoint_uri'
] as const
const flowCategories = [
  'APPOINTMENT_BOOKING',
  'CONTACT_US',
  'CUSTOMER_SUPPORT',
  'LEAD_GENERATION',
  'SIGN_IN',
  'SIGN_UP',
  'SURVEY',
  'OTHER'
] as const
const phoneFields = [
  'display_phone_number',
  'verified_name',
  'status',
  'quality_rating',
  'code_verification_status',
  'name_status',
  'new_name_status',
  'messaging_limit_tier'
] as const

const flowJson = {
  screens: [
    {
      id: 'WELCOME',
      layout: {
        children: [
          { text: 'Hello', type: 'TextHeading' },
          { label: 'Finish', 'on-click-action': { name: 'complete', payload: {} }, type: 'Footer' }
        ],
        type: 'SingleColumnLayout'
      },
      terminal: true,
      title: 'Welcome'
    }
  ],
  version: '7.3'
}

const browserUploads =
  'Meta rejects these uploads from a browser. Copy the code and run it on your server.'
const appSecret =
  'It needs the app secret, which must never be in a browser. Copy the code and run it on your server.'

const templates = [
  withInput('templates', 'list', {
    docs: 'templates/template-management',
    examples: {
      Approved: { fields: ['name', 'status', 'language'], limit: 10, status: 'APPROVED' },
      Utility: { category: 'UTILITY', fields: ['name', 'category'], language: 'en_US' }
    },
    fields: [
      { key: 'fields', kind: 'choices', label: 'Fields', optional: true, options: templateFields },
      {
        key: 'status',
        kind: 'select',
        label: 'Status',
        optional: true,
        options: ['APPROVED', 'PENDING', 'REJECTED', 'PAUSED', 'DISABLED']
      },
      {
        key: 'category',
        kind: 'select',
        label: 'Category',
        optional: true,
        options: templateCategories
      },
      { key: 'language', kind: 'text', label: 'Language', mono: true, optional: true },
      {
        hint: 'Meta does not document whether a part of the name is enough.',
        key: 'name',
        kind: 'text',
        label: 'Name',
        mono: true,
        optional: true
      },
      ...PAGE
    ],
    risk: 'read',
    summary: 'One page of the templates of the account.',
    title: 'List'
  }),
  withInput('templates', 'listAll', {
    docs: 'templates/template-management',
    examples: { Names: { fields: ['name', 'status', 'language'] } },
    fields: [
      { key: 'fields', kind: 'choices', label: 'Fields', optional: true, options: templateFields }
    ],
    risk: 'read',
    summary: 'Follows the pages for you. Look at the requests below.',
    title: 'List all'
  }),
  withArguments('templates', 'get', {
    args: ({ templateId: id }) => [id],
    docs: 'templates/template-management',
    examples: { Template: { templateId: TEMPLATE_ID } },
    fields: [templateId],
    risk: 'read',
    summary: 'One template by its ID.',
    title: 'Get'
  }),
  withInput('templates', 'create', {
    docs: 'templates/template-management',
    examples: {
      Utility: {
        category: 'UTILITY',
        components: [
          {
            example: { body_text: [['Ana', 'A-1234']] },
            text: 'Hi {{1}}, your order {{2}} is ready.',
            type: 'BODY'
          },
          { text: 'Example Coffee', type: 'FOOTER' },
          {
            buttons: [{ text: 'See it', type: 'URL', url: 'https://example.com/orders' }],
            type: 'BUTTONS'
          }
        ],
        language: 'en_US',
        name: 'order_ready'
      },
      'Quick replies': {
        category: 'MARKETING',
        components: [
          { format: 'TEXT', text: 'We miss you', type: 'HEADER' },
          { text: 'Come back this week and get a free coffee.', type: 'BODY' },
          {
            buttons: [
              { text: 'I want it', type: 'QUICK_REPLY' },
              { text: 'Stop promotions', type: 'QUICK_REPLY' }
            ],
            type: 'BUTTONS'
          }
        ],
        language: 'en_US',
        name: 'come_back'
      }
    },
    fields: [
      {
        hint: 'Lowercase letters, numbers and underscores.',
        key: 'name',
        kind: 'text',
        label: 'Name',
        max: 512,
        mono: true
      },
      { key: 'language', kind: 'text', label: 'Language', mono: true },
      { key: 'category', kind: 'select', label: 'Category', options: templateCategories },
      { key: 'components', kind: 'json', label: 'Components', rows: 16 }
    ],
    note: 'Meta reviews the template. The result arrives in a webhook.',
    preview: 'template',
    summary: 'Creates a template and sends it to review.',
    title: 'Create'
  }),
  withArguments('templates', 'edit', {
    args: ({ templateId: id, changes }) => [id, changes],
    docs: 'templates/template-management',
    examples: {
      Text: {
        changes: { components: [{ text: 'Your order is ready.', type: 'BODY' as const }] },
        templateId: TEMPLATE_ID
      }
    },
    fields: [
      templateId,
      { key: 'changes.components', kind: 'json', label: 'Components', optional: true, rows: 10 },
      {
        key: 'changes.category',
        kind: 'select',
        label: 'Category',
        optional: true,
        options: templateCategories
      }
    ],
    note: 'The components replace all the existing ones, and Meta reviews the template again.',
    preview: 'template',
    summary: 'Changes the content or the category.',
    title: 'Edit'
  }),
  withInput('templates', 'searchLibrary', {
    docs: 'templates/template-library',
    examples: { Deliveries: { search: 'delivery' }, Payments: { topic: 'PAYMENTS' } },
    fields: [
      {
        hint: 'Text in the name or the content.',
        key: 'search',
        kind: 'text',
        label: 'Search',
        optional: true
      },
      {
        key: 'topic',
        kind: 'select',
        label: 'Topic',
        optional: true,
        options: ['ACCOUNT_UPDATE', 'CUSTOMER_FEEDBACK', 'ORDER_MANAGEMENT', 'PAYMENTS']
      },
      {
        key: 'industry',
        kind: 'select',
        label: 'Industry',
        optional: true,
        options: ['E_COMMERCE', 'FINANCIAL_SERVICES']
      },
      { key: 'language', kind: 'text', label: 'Language', mono: true, optional: true },
      ...PAGE
    ],
    risk: 'read',
    summary: 'Templates that Meta already wrote for common cases.',
    title: 'Search the library'
  }),
  withInput('templates', 'createFromLibrary', {
    docs: 'templates/template-library',
    examples: {
      Delivery: {
        category: 'UTILITY',
        language: 'en_US',
        library_template_button_inputs: [
          { type: 'URL', url: { base_url: 'https://example.com/orders/{{1}}' } }
        ],
        library_template_name: 'delivery_update_1',
        name: 'my_delivery_update'
      }
    },
    fields: [
      {
        hint: 'Lowercase letters, numbers and underscores.',
        key: 'name',
        kind: 'text',
        label: 'Name',
        max: 512,
        mono: true
      },
      { key: 'language', kind: 'text', label: 'Language', mono: true },
      { key: 'category', kind: 'select', label: 'Category', options: templateCategories },
      {
        hint: 'The exact name of the template in the library.',
        key: 'library_template_name',
        kind: 'text',
        label: 'Library template',
        mono: true
      },
      {
        hint: 'Required when the template has buttons: your URL or phone number.',
        key: 'library_template_button_inputs',
        kind: 'json',
        label: 'Buttons',
        optional: true,
        rows: 8
      }
    ],
    note: 'The fixed content cannot be edited. Meta checks the parameters when it is sent.',
    summary: 'Creates a template from one of the library.',
    title: 'Create from the library'
  }),
  withArguments('templates', 'delete', {
    args: ({ templateIds }) => [templateIds],
    docs: 'templates/template-management',
    examples: { Template: { templateIds: [TEMPLATE_ID] } },
    fields: [{ itemLabel: 'template', key: 'templateIds', kind: 'texts', label: 'Template IDs' }],
    note: 'The name of an approved template cannot be used again for 30 days.',
    risk: 'danger',
    summary: 'Deletes templates by their ID.',
    title: 'Delete'
  }),
  withArguments('templates', 'deleteByName', {
    args: ({ name }) => [name],
    docs: 'templates/template-management',
    examples: { Template: { name: 'order_shipped' } },
    fields: [{ key: 'name', kind: 'text', label: 'Name', lookup: 'templates', mono: true }],
    note: 'Deletes the template in all languages. Its name cannot be used again for 30 days.',
    risk: 'danger',
    summary: 'Deletes every language of a template.',
    title: 'Delete by name'
  }),
  withInput('templates', 'getAnalytics', {
    docs: 'analytics#template-analytics',
    examples: { Month: { end: '2026-11-30', start: '2026-11-01', templateIds: [TEMPLATE_ID] } },
    fields: [
      { itemLabel: 'template', key: 'templateIds', kind: 'texts', label: 'Template IDs' },
      { hint: 'Up to 90 days ago.', key: 'start', kind: 'text', label: 'Start', mono: true },
      { key: 'end', kind: 'text', label: 'End', mono: true }
    ],
    note: 'Fails with the Meta code 200007 until the account enables the analytics.',
    risk: 'read',
    summary: 'How many messages were sent, delivered, read and clicked.',
    title: 'Analytics'
  }),
  withoutInput('templates', 'enableAnalytics', {
    docs: 'analytics#confirming-template-analytics',
    note: 'They cannot be disabled afterwards.',
    risk: 'danger',
    summary: 'Starts to collect the analytics of the templates.',
    title: 'Enable analytics'
  }),
  withInput('uploads', 'create', {
    docs: 'https://developers.facebook.com/docs/graph-api/guides/upload',
    examples: { File: { file: new File(['Hello'], 'example.pdf', { type: 'application/pdf' }) } },
    fields: [{ key: 'file', kind: 'file', label: 'File' }],
    serverOnly: browserUploads,
    summary:
      'Uploads the example of a template header, or a profile picture, and returns a handle.',
    title: 'Upload an example'
  })
]

const flows = [
  withInput('flows', 'list', {
    docs: 'flows/guides/flowsapi',
    examples: { Flows: { fields: ['name', 'status', 'categories'], limit: 10 } },
    fields: [
      { key: 'fields', kind: 'choices', label: 'Fields', optional: true, options: flowFields },
      ...PAGE
    ],
    risk: 'read',
    summary: 'One page of the Flows of the account.',
    title: 'List'
  }),
  withArguments('flows', 'get', {
    args: ({ flowId: id, fields }) => [id, { fields }],
    docs: 'flows/guides/flowsapi',
    examples: {
      Flow: { fields: ['name' as const, 'status' as const, 'preview' as const], flowId: FLOW_ID }
    },
    fields: [
      flowId,
      { key: 'fields', kind: 'choices', label: 'Fields', optional: true, options: flowFields }
    ],
    risk: 'read',
    summary: 'One Flow, with its preview page and why it cannot be sent.',
    title: 'Get'
  }),
  withArguments('flows', 'getJson', {
    args: ({ flowId: id }) => [id],
    docs: 'flows/guides/flowsapi',
    examples: { Flow: { flowId: FLOW_ID } },
    fields: [flowId],
    note: 'In live mode, a NETWORK_ERROR means that the file server does not allow browsers.',
    risk: 'read',
    summary: 'Downloads the JSON of a Flow.',
    title: 'Get the JSON'
  }),
  withInput('flows', 'create', {
    docs: 'flows/guides/flowsapi',
    examples: {
      Draft: { categories: ['APPOINTMENT_BOOKING'], name: 'Appointments' },
      'With JSON': { categories: ['OTHER'], json: flowJson, name: 'Welcome' }
    },
    fields: [
      { key: 'name', kind: 'text', label: 'Name' },
      { key: 'categories', kind: 'choices', label: 'Categories', options: flowCategories },
      { key: 'json', kind: 'json', label: 'Flow JSON', optional: true, rows: 14 },
      {
        hint: 'Only for Flows that exchange data.',
        key: 'endpointUri',
        kind: 'text',
        label: 'Endpoint URL',
        mono: true,
        optional: true
      },
      {
        hint: 'A published Flow cannot be deleted.',
        key: 'publish',
        kind: 'switch',
        label: 'Publish it',
        optional: true
      }
    ],
    summary: 'Creates a draft, which can be deleted.',
    title: 'Create'
  }),
  withArguments('flows', 'update', {
    args: ({ flowId: id, changes }) => [id, changes],
    docs: 'flows/guides/flowsapi',
    examples: { Name: { changes: { name: 'Book an appointment' }, flowId: FLOW_ID } },
    fields: [
      flowId,
      { key: 'changes.name', kind: 'text', label: 'Name', optional: true },
      {
        key: 'changes.categories',
        kind: 'choices',
        label: 'Categories',
        optional: true,
        options: flowCategories
      },
      {
        key: 'changes.endpointUri',
        kind: 'text',
        label: 'Endpoint URL',
        mono: true,
        optional: true
      }
    ],
    summary: 'Changes the name, the categories or the endpoint.',
    title: 'Update'
  }),
  withArguments('flows', 'updateJson', {
    args: ({ flowId: id, json }) => [id, json],
    docs: 'flows/guides/flowsapi',
    examples: { JSON: { flowId: FLOW_ID, json: flowJson } },
    fields: [flowId, { key: 'json', kind: 'json', label: 'Flow JSON', rows: 18 }],
    note: 'Meta saves it even when it has errors. Check the validation errors in the result.',
    summary: 'Replaces the content of the Flow.',
    title: 'Update the JSON'
  }),
  withArguments('flows', 'publish', {
    args: ({ flowId: id }) => [id],
    docs: 'flows/guides/flowsapi',
    examples: { Flow: { flowId: FLOW_ID } },
    fields: [flowId],
    note: 'A published Flow cannot be deleted, only deprecated.',
    risk: 'danger',
    summary: 'Makes a draft available to the users.',
    title: 'Publish'
  }),
  withArguments('flows', 'deprecate', {
    args: ({ flowId: id }) => [id],
    docs: 'flows/guides/flowsapi',
    examples: { Flow: { flowId: FLOW_ID } },
    fields: [flowId],
    note: 'The Flow can no longer be sent or opened.',
    risk: 'danger',
    summary: 'Retires a published Flow.',
    title: 'Deprecate'
  }),
  withArguments('flows', 'delete', {
    args: ({ flowId: id }) => [id],
    docs: 'flows/guides/flowsapi',
    examples: { Flow: { flowId: FLOW_ID } },
    fields: [flowId],
    note: 'Only for drafts.',
    risk: 'danger',
    summary: 'Deletes a draft.',
    title: 'Delete'
  }),
  withoutInput('flows', 'getPublicKey', {
    docs: 'flows/guides/whatsapp-business-encryption',
    risk: 'read',
    summary: 'The key that encrypts the requests to your endpoint.',
    title: 'Get the public key'
  }),
  withArguments('flows', 'setPublicKey', {
    args: ({ publicKey }) => [publicKey],
    docs: 'flows/guides/whatsapp-business-encryption',
    examples: { Key: { publicKey: '-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----' } },
    fields: [
      {
        hint: 'In PEM format. Never paste the private one.',
        key: 'publicKey',
        kind: 'text',
        label: 'Public key',
        mono: true,
        multiline: true
      }
    ],
    note: 'Endpoints that use the private key of the previous one stop working.',
    risk: 'danger',
    summary: 'Changes the key of the phone number.',
    title: 'Set the public key'
  })
]

const accountFields = [
  'name',
  'currency',
  'timezone_id',
  'account_review_status',
  'business_verification_status',
  'health_status',
  'whatsapp_business_manager_messaging_limit',
  'is_enabled_for_insights'
] as const

type PricingForm = Omit<PricingAnalyticsInput, 'start' | 'end'> & { start: string; end: string }

const account = [
  withInput('account', 'get', {
    docs: 'reference/whatsapp-business-account/whatsapp-business-account-api',
    examples: {
      Health: {
        fields: ['name', 'currency', 'timezone_id', 'account_review_status', 'health_status']
      }
    },
    fields: [
      { key: 'fields', kind: 'choices', label: 'Fields', optional: true, options: accountFields }
    ],
    risk: 'read',
    summary: 'The details of the account, and whether it can send messages.',
    title: 'Get'
  }),
  withArguments('account', 'getPricingAnalytics', {
    args: ({ start, end, ...input }: PricingForm) => [
      { ...input, end: new Date(end), start: new Date(start) }
    ],
    docs: 'analytics#pricing-analytics',
    examples: {
      'By category': {
        dimensions: ['PRICING_CATEGORY' as const],
        end: '2026-12-08',
        granularity: 'DAILY' as const,
        start: '2026-12-01'
      }
    },
    fields: [
      { hint: 'Up to one year ago.', key: 'start', kind: 'text', label: 'Start', mono: true },
      { key: 'end', kind: 'text', label: 'End', mono: true },
      {
        key: 'granularity',
        kind: 'select',
        label: 'Period',
        options: ['HALF_HOUR', 'DAILY', 'MONTHLY']
      },
      {
        key: 'dimensions',
        kind: 'choices',
        label: 'Split by',
        optional: true,
        options: ['PRICING_CATEGORY', 'PRICING_TYPE', 'COUNTRY', 'PHONE', 'TIER']
      },
      {
        itemLabel: 'country',
        key: 'countryCodes',
        kind: 'texts',
        label: 'Countries',
        optional: true
      }
    ],
    risk: 'read',
    summary: 'How many messages were delivered, and what they cost.',
    title: 'Costs'
  })
]

const media = [
  withInput('media', 'upload', {
    docs: 'business-phone-numbers/media',
    examples: { File: { file: new File(['Hello'], 'hello.txt', { type: 'text/plain' }) } },
    fields: [
      { key: 'file', kind: 'file', label: 'File' },
      { key: 'filename', kind: 'text', label: 'File name', optional: true }
    ],
    summary: 'Uploads a file once to send it many times. It lasts 30 days.',
    title: 'Upload'
  }),
  withArguments('media', 'get', {
    args: ({ mediaId: id }) => [id],
    docs: 'business-phone-numbers/media',
    examples: { File: { mediaId: MEDIA_ID } },
    fields: [mediaId],
    risk: 'read',
    summary: 'The details of a file and a URL that lasts 5 minutes.',
    title: 'Get'
  }),
  withArguments('media', 'download', {
    args: ({ mediaId: id }) => [id],
    docs: 'business-phone-numbers/media',
    examples: { File: { mediaId: MEDIA_ID } },
    fields: [mediaId],
    risk: 'read',
    summary: 'The content of a file that a user sent. Look at the two requests below.',
    title: 'Download'
  }),
  withArguments('media', 'delete', {
    args: ({ mediaId: id }) => [id],
    docs: 'business-phone-numbers/media',
    examples: { File: { mediaId: MEDIA_ID } },
    fields: [mediaId],
    risk: 'danger',
    summary: 'Deletes a file from Meta.',
    title: 'Delete'
  })
]

const phoneNumbers = [
  withInput('phoneNumbers', 'list', {
    docs: 'business-phone-numbers/phone-numbers',
    examples: { Numbers: { fields: ['display_phone_number', 'verified_name', 'status'] } },
    fields: [
      { key: 'fields', kind: 'choices', label: 'Fields', optional: true, options: phoneFields },
      ...PAGE
    ],
    risk: 'read',
    summary: 'The phone numbers of the account.',
    title: 'List'
  }),
  withInput('phoneNumbers', 'get', {
    docs: 'business-phone-numbers/phone-numbers',
    examples: { Status: { fields: ['verified_name', 'status', 'quality_rating'] } },
    fields: [
      { key: 'fields', kind: 'choices', label: 'Fields', optional: true, options: phoneFields }
    ],
    risk: 'read',
    summary: 'The phone number of the configuration.',
    title: 'Get'
  }),
  withInput('phoneNumbers', 'requestCode', {
    docs: 'business-phone-numbers/phone-numbers#verify-phone-numbers',
    examples: { SMS: { language: 'en_US', method: 'SMS' } },
    fields: [
      { key: 'method', kind: 'select', label: 'Method', options: ['SMS', 'VOICE'] },
      { key: 'language', kind: 'text', label: 'Language', mono: true }
    ],
    note: 'Fails when the phone number is already verified.',
    summary: 'Step 1 to register a number: get a code.',
    title: 'Request a code'
  }),
  withArguments('phoneNumbers', 'verifyCode', {
    args: ({ code }) => [code],
    docs: 'business-phone-numbers/phone-numbers#verify-phone-numbers',
    examples: { Code: { code: '123456' } },
    fields: [{ key: 'code', kind: 'text', label: 'Code', mono: true }],
    summary: 'Step 2: prove that the number is yours.',
    title: 'Verify the code'
  }),
  withInput('phoneNumbers', 'register', {
    docs: 'business-phone-numbers/registration',
    examples: { Register: { pin: '123456' } },
    fields: [
      pin,
      {
        hint: 'A country code, to store the messages there.',
        key: 'dataLocalizationRegion',
        kind: 'text',
        label: 'Storage region',
        mono: true,
        optional: true
      }
    ],
    note: 'Meta allows 10 attempts every 72 hours. If the number has no PIN, this one is set.',
    risk: 'danger',
    summary: 'Step 3: use the number with Cloud API.',
    title: 'Register'
  }),
  withoutInput('phoneNumbers', 'deregister', {
    docs: 'business-phone-numbers/registration',
    note: 'The phone number stops sending and receiving messages until it is registered again.',
    risk: 'danger',
    summary: 'Stops using the number with Cloud API.',
    title: 'Deregister'
  }),
  withArguments('phoneNumbers', 'setPin', {
    args: ({ pin: value }) => [value],
    docs: 'business-phone-numbers/two-step-verification',
    examples: { PIN: { pin: '123456' } },
    fields: [pin],
    note: 'Keep the PIN: Meta asks for it to register the number again.',
    risk: 'danger',
    summary: 'Changes the PIN of the two-step verification.',
    title: 'Set the PIN'
  }),
  withArguments('phoneNumbers', 'updateDisplayName', {
    args: ({ name }) => [name],
    docs: 'display-names',
    examples: { Name: { name: 'Example Coffee' } },
    fields: [{ key: 'name', kind: 'text', label: 'Name' }],
    note: 'Meta reviews the name, and allows 10 changes in 30 days.',
    risk: 'danger',
    summary: 'Asks for a new name.',
    title: 'Change the name'
  }),
  withoutInput('phoneNumbers', 'getSettings', {
    docs: 'reference/whatsapp-business-phone-number/settings-api',
    risk: 'read',
    summary: 'The settings of calls, encryption and storage.',
    title: 'Get the settings'
  }),
  withInput('phoneNumbers', 'updateSettings', {
    docs: 'reference/whatsapp-business-phone-number/settings-api',
    examples: {
      'Identity check': { user_identity_change: { enable_identity_key_check: true } },
      Storage: { storage_configuration: { enabled: true, region: 'BR' } }
    },
    fields: [
      {
        key: 'user_identity_change.enable_identity_key_check',
        kind: 'switch',
        label: 'Check the identity of the users',
        when: 'user_identity_change'
      },
      {
        key: 'storage_configuration.enabled',
        kind: 'switch',
        label: 'Store the messages in one country',
        when: 'storage_configuration'
      },
      {
        key: 'storage_configuration.region',
        kind: 'text',
        label: 'Region',
        mono: true,
        optional: true,
        when: 'storage_configuration'
      }
    ],
    note: 'Meta accepts one setting in each request.',
    summary: 'Changes one setting.',
    title: 'Update the settings'
  }),
  withoutInput('phoneNumbers', 'getAutomation', {
    docs: 'business-phone-numbers/conversational-components',
    risk: 'read',
    summary: 'The prompts and the commands that users see.',
    title: 'Get prompts and commands'
  }),
  withInput('phoneNumbers', 'updateAutomation', {
    docs: 'business-phone-numbers/conversational-components',
    examples: {
      Coffee: {
        commands: [
          { command_description: 'Track an order', command_name: 'order' },
          { command_description: 'See the menu of today', command_name: 'menu' }
        ],
        prompts: ['Track my order', 'Talk to an agent']
      }
    },
    fields: [
      {
        hint: 'Up to 4, with 80 characters and no emojis.',
        itemLabel: 'prompt',
        key: 'prompts',
        kind: 'texts',
        label: 'Prompts',
        maxItems: 4,
        optional: true
      },
      {
        fields: [
          {
            hint: 'Without the /.',
            key: 'command_name',
            kind: 'text',
            label: 'Name',
            max: 32,
            mono: true
          },
          { key: 'command_description', kind: 'text', label: 'Description', max: 256 }
        ],
        itemLabel: 'command',
        key: 'commands',
        kind: 'list',
        label: 'Commands',
        maxItems: 30,
        optional: true
      },
      { key: 'enable_welcome_message', kind: 'switch', label: 'Welcome message', optional: true }
    ],
    note: 'Users see the change. Meta does not document whether the fields that are left out are kept.',
    summary: 'Sets the prompts and the commands of the chat.',
    title: 'Set prompts and commands'
  })
]

const profile = [
  withoutInput('profile', 'get', {
    docs: 'business-profiles',
    risk: 'read',
    summary: 'What users see about your business.',
    title: 'Get'
  }),
  withInput('profile', 'update', {
    docs: 'business-profiles',
    examples: {
      Profile: {
        about: 'Open from 8:00 to 18:00',
        email: 'hello@example.com',
        vertical: 'RESTAURANT',
        websites: ['https://example.com']
      }
    },
    fields: [
      { key: 'about', kind: 'text', label: 'About', max: 139, optional: true },
      {
        key: 'description',
        kind: 'text',
        label: 'Description',
        max: 512,
        multiline: true,
        optional: true
      },
      { key: 'address', kind: 'text', label: 'Address', max: 256, optional: true },
      { key: 'email', kind: 'text', label: 'Email', max: 128, optional: true },
      {
        itemLabel: 'website',
        key: 'websites',
        kind: 'texts',
        label: 'Websites',
        maxItems: 2,
        optional: true
      },
      {
        key: 'vertical',
        kind: 'select',
        label: 'Industry',
        optional: true,
        options: [
          'APPAREL',
          'AUTO',
          'BEAUTY',
          'EDU',
          'ENTERTAIN',
          'EVENT_PLAN',
          'FINANCE',
          'GOVT',
          'GROCERY',
          'HEALTH',
          'HOTEL',
          'NONPROFIT',
          'OTHER',
          'PROF_SERVICES',
          'RESTAURANT',
          'RETAIL',
          'TRAVEL'
        ]
      }
    ],
    note: 'Users see the change. Only the fields that are present change.',
    summary: 'Changes the public information.',
    title: 'Update'
  })
]

const userFields: Field[] = [
  {
    fields: [
      { key: 'phone', kind: 'text', label: 'Phone', mono: true, when: 'phone' },
      { key: 'userId', kind: 'text', label: 'User ID', mono: true, when: 'userId' }
    ],
    itemLabel: 'user',
    key: 'users',
    kind: 'list',
    label: 'Users'
  }
]
const users = {
  'By phone': { users: [{ phone: USER_PHONE }] },
  'By user ID': { users: [{ userId: USER_ID }] }
}

const blockedUsers = [
  withoutInput('blockedUsers', 'list', {
    docs: 'block-users',
    risk: 'read',
    summary: 'The users that you blocked.',
    title: 'List'
  }),
  withArguments('blockedUsers', 'block', {
    args: (input) => [input.users],
    docs: 'block-users',
    examples: users,
    fields: userFields,
    note: 'They must have written to you in the last 24 hours. It can work only for some of them.',
    summary: 'Stops the messages from some users.',
    title: 'Block'
  }),
  withArguments('blockedUsers', 'unblock', {
    args: (input) => [input.users],
    docs: 'block-users',
    examples: users,
    fields: userFields,
    summary: 'Accepts the messages from some users again.',
    title: 'Unblock'
  })
]

const qrCodes = [
  withoutInput('qrCodes', 'list', {
    docs: 'qr-codes',
    risk: 'read',
    summary: 'The QR codes of the phone number.',
    title: 'List'
  }),
  withInput('qrCodes', 'create', {
    docs: 'qr-codes',
    examples: { Table: { image: 'SVG', message: 'I want to book a table' } },
    fields: [
      {
        hint: 'What the user finds already written.',
        key: 'message',
        kind: 'text',
        label: 'Message',
        max: 140
      },
      { key: 'image', kind: 'select', label: 'Image', optional: true, options: ['SVG', 'PNG'] }
    ],
    summary: 'A QR code and a link that open a chat with you.',
    title: 'Create'
  }),
  withArguments('qrCodes', 'update', {
    args: ({ code, message }) => [code, message],
    docs: 'qr-codes',
    examples: { Menu: { code: '4O4YGZEG3RIVE1', message: 'I want to see the menu' } },
    fields: [qrCode, { key: 'message', kind: 'text', label: 'Message', max: 140 }],
    summary: 'Changes the message. The printed codes keep working.',
    title: 'Update'
  }),
  withArguments('qrCodes', 'delete', {
    args: ({ code }) => [code],
    docs: 'qr-codes',
    examples: { Code: { code: '4O4YGZEG3RIVE1' } },
    fields: [qrCode],
    note: 'The QR code and its link stop working.',
    risk: 'danger',
    summary: 'Deletes a QR code.',
    title: 'Delete'
  })
]

const callbackFields: Field[] = [
  { key: 'callbackUrl', kind: 'text', label: 'URL', mono: true },
  {
    hint: 'Meta sends it to verify the URL.',
    key: 'verifyToken',
    kind: 'text',
    label: 'Verify token',
    mono: true
  }
]
const callback = { callbackUrl: 'https://staging.example.com/webhook', verifyToken: 'VERIFY_TOKEN' }

const subscriptions = [
  withoutInput('webhooks', 'listApps', {
    docs: 'webhooks/override',
    risk: 'read',
    summary: 'The apps that receive the webhooks of the account.',
    title: 'List the apps'
  }),
  withArguments('webhooks', 'subscribe', {
    args: (input: { callback?: typeof callback }) => [input.callback],
    docs: 'webhooks/override',
    examples: { 'URL of the app': {}, 'Another URL': { callback } },
    fields: callbackFields.map((field) => ({
      ...field,
      key: `callback.${field.key}`,
      when: 'callback'
    })),
    note: 'Without another URL, it removes the one that the account had.',
    risk: 'danger',
    summary: 'Sends the webhooks of the account to your app.',
    title: 'Subscribe'
  }),
  withoutInput('webhooks', 'unsubscribe', {
    docs: 'webhooks/override',
    note: 'The app of the token stops receiving the webhooks of the account.',
    risk: 'danger',
    summary: 'Stops the webhooks of the account.',
    title: 'Unsubscribe'
  }),
  withInput('webhooks', 'setPhoneNumberCallback', {
    docs: 'webhooks/override',
    examples: { URL: callback },
    fields: callbackFields,
    note: 'The webhooks of the phone number go to this URL instead of the current one.',
    risk: 'danger',
    summary: 'Uses another URL for one phone number.',
    title: 'Set the URL of a number'
  }),
  withoutInput('webhooks', 'listAppSubscriptions', {
    docs: 'https://developers.facebook.com/docs/graph-api/reference/app/subscriptions',
    risk: 'read',
    serverOnly: appSecret,
    summary: 'The fields of the webhooks that the app receives.',
    title: 'List the fields of the app'
  }),
  withInput('webhooks', 'subscribeApp', {
    docs: 'webhooks/create-webhook-endpoint',
    examples: {
      Messages: {
        callbackUrl: 'https://example.com/webhook',
        fields: ['messages', 'message_template_status_update'],
        verifyToken: 'VERIFY_TOKEN'
      }
    },
    fields: [
      ...callbackFields,
      { itemLabel: 'field', key: 'fields', kind: 'texts', label: 'Fields' },
      { key: 'includeValues', kind: 'switch', label: 'Include the values', optional: true }
    ],
    note: 'Meta first sends a request to verify the URL. The other fields are kept.',
    serverOnly: appSecret,
    summary: 'Adds fields to the webhooks of the app, and sets its URL.',
    title: 'Subscribe the app to fields'
  }),
  withArguments('webhooks', 'unsubscribeApp', {
    args: ({ fields }: { fields?: string[] }) => [fields],
    docs: 'https://developers.facebook.com/docs/graph-api/reference/app/subscriptions',
    examples: { Flows: { fields: ['flows'] } },
    fields: [{ itemLabel: 'field', key: 'fields', kind: 'texts', label: 'Fields', optional: true }],
    note: 'Without fields, the app stops receiving all the WhatsApp webhooks.',
    risk: 'danger',
    serverOnly: appSecret,
    summary: 'Removes fields from the webhooks of the app.',
    title: 'Unsubscribe the app from fields'
  }),
  withoutInput('webhooks', 'removePhoneNumberCallback', {
    docs: 'webhooks/override',
    note: 'The phone number uses the URL of the account or the app again.',
    risk: 'danger',
    summary: 'Goes back to the previous URL.',
    title: 'Remove the URL of a number'
  })
]

const tokens = [
  withoutInput('tokens', 'inspect', {
    docs: 'https://developers.facebook.com/docs/graph-api/reference/debug_token',
    risk: 'read',
    serverOnly: appSecret,
    summary: 'Whether the token is valid, when it expires and what it can do.',
    title: 'Inspect'
  }),
  withInput('tokens', 'exchange', {
    docs: 'https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived',
    examples: { 'System user': { isSystemUser: true } },
    fields: [{ key: 'isSystemUser', kind: 'switch', label: 'System user', optional: true }],
    serverOnly: appSecret,
    summary: 'A new token that lasts about 60 days.',
    title: 'Renew'
  }),
  withInput('tokens', 'createForSystemUser', {
    docs: 'https://developers.facebook.com/docs/business-management-apis/system-users/install-apps-and-generate-tokens',
    examples: {
      Messaging: {
        scopes: ['whatsapp_business_messaging', 'whatsapp_business_management'],
        systemUserId: '100012345678901'
      }
    },
    fields: [
      { key: 'systemUserId', kind: 'text', label: 'System user ID', mono: true },
      { itemLabel: 'permission', key: 'scopes', kind: 'texts', label: 'Permissions' },
      { key: 'neverExpires', kind: 'switch', label: 'Never expires', optional: true }
    ],
    serverOnly: appSecret,
    summary: 'A token for a system user of the business.',
    title: 'Create'
  })
]

export {
  account,
  blockedUsers,
  flows,
  media,
  phoneNumbers,
  profile,
  qrCodes,
  subscriptions,
  templates,
  tokens
}
