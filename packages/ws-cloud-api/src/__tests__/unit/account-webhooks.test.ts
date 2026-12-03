import { describe, expect, it } from 'vite-plus/test'

import type { WebhookEvent } from '@/webhooks'

import { parseWebhook } from '@/webhooks'

function parse(field: string, value: unknown): WebhookEvent[] {
  return parseWebhook({
    entry: [{ changes: [{ field, value }], id: 'WABA_ID', time: 1_700_000_000 }],
    object: 'whatsapp_business_account'
  })
}

const rawTemplate = {
  message_template_id: 123,
  message_template_language: 'es',
  message_template_name: 'N'
}
const template = { language: 'es', name: 'N', templateId: '123' }
const date = new Date(1_700_000_000_000)

const cases: [field: string, value: object, expected: object][] = [
  [
    'message_template_status_update',
    {
      ...rawTemplate,
      event: 'REJECTED',
      message_template_category: 'MARKETING',
      reason: 'INVALID_FORMAT',
      rejection_info: { reason: 'R', recommendation: 'F' }
    },
    {
      ...template,
      category: 'MARKETING',
      reason: 'INVALID_FORMAT',
      rejection: { reason: 'R', recommendation: 'F' },
      status: 'REJECTED',
      type: 'templateStatus'
    }
  ],
  [
    'message_template_status_update',
    {
      ...rawTemplate,
      disable_info: { disable_date: '1700000000' },
      event: 'DISABLED',
      other_info: { description: 'D', title: 'DISABLED' },
      reason: null
    },
    {
      ...template,
      disabledAt: date,
      pause: { description: 'D', title: 'DISABLED' },
      reason: undefined,
      status: 'DISABLED'
    }
  ],
  [
    'message_template_quality_update',
    { ...rawTemplate, new_quality_score: 'YELLOW', previous_quality_score: 'GREEN' },
    { ...template, previousQuality: 'GREEN', quality: 'YELLOW', type: 'templateQuality' }
  ],
  [
    'template_category_update',
    {
      ...rawTemplate,
      category_update_timestamp: 1_700_000_000,
      correct_category: 'MARKETING',
      new_category: 'UTILITY'
    },
    {
      ...template,
      category: 'UTILITY',
      changesAt: date,
      nextCategory: 'MARKETING',
      type: 'templateCategory'
    }
  ],
  [
    'template_category_update',
    { ...rawTemplate, new_category: 'MARKETING', previous_category: 'UTILITY' },
    { category: 'MARKETING', nextCategory: undefined, previousCategory: 'UTILITY' }
  ],
  [
    'flows',
    {
      event: 'FLOW_STATUS_CHANGE',
      flow_id: 'F',
      message: 'M',
      new_status: 'PUBLISHED',
      old_status: 'DRAFT'
    },
    {
      event: 'FLOW_STATUS_CHANGE',
      flowId: 'F',
      message: 'M',
      previousStatus: 'DRAFT',
      status: 'PUBLISHED',
      type: 'flow'
    }
  ],
  [
    'flows',
    { alert_state: 'ACTIVATED', event: 'ENDPOINT_LATENCY', flow_id: 'F', p90_latency: 8000 },
    { alertState: 'ACTIVATED', raw: { p90_latency: 8000 } }
  ],
  [
    'phone_number_name_update',
    {
      decision: 'REJECTED',
      display_phone_number: '15550000000',
      rejection_reason: 'NAME_FORMAT_UNACCEPTABLE',
      requested_verified_name: 'N'
    },
    {
      decision: 'REJECTED',
      displayPhoneNumber: '15550000000',
      name: 'N',
      rejectionReason: 'NAME_FORMAT_UNACCEPTABLE',
      type: 'phoneNumberName'
    }
  ],
  [
    'phone_number_quality_update',
    { current_limit: 'TIER_10K', event: 'UPGRADE', old_limit: 'TIER_2K' },
    { event: 'UPGRADE', limit: 'TIER_10K', previousLimit: 'TIER_2K', type: 'phoneNumberQuality' }
  ],
  [
    'phone_number_quality_update',
    {
      current_limit: 'TIER_2K',
      event: 'THROUGHPUT_UPGRADE',
      max_daily_conversations_per_business: 'TIER_UNLIMITED'
    },
    { limit: 'TIER_UNLIMITED' }
  ],
  [
    'security',
    { display_phone_number: '15550000000', event: 'PIN_RESET_REQUEST', requester: 'R' },
    {
      displayPhoneNumber: '15550000000',
      event: 'PIN_RESET_REQUEST',
      requesterId: 'R',
      type: 'security'
    }
  ],
  [
    'account_update',
    {
      event: 'ACCOUNT_RESTRICTION',
      restriction_info: [
        {
          expiration: 1_700_000_000,
          remediation: 'R',
          restriction_type: 'RESTRICTED_BIZ_INITIATED_MESSAGING'
        }
      ]
    },
    {
      event: 'ACCOUNT_RESTRICTION',
      restrictions: [
        { expiresAt: date, remediation: 'R', type: 'RESTRICTED_BIZ_INITIATED_MESSAGING' }
      ],
      type: 'accountUpdate'
    }
  ],
  [
    'account_update',
    {
      ban_info: { waba_ban_date: 'D', waba_ban_state: 'DISABLE' },
      event: 'DISABLED_UPDATE',
      phone_number: '15550000000',
      violation_info: { violation_type: 'SCAM' }
    },
    {
      ban: { date: 'D', state: 'DISABLE' },
      displayPhoneNumber: '15550000000',
      restrictions: [],
      violationType: 'SCAM'
    }
  ],
  [
    'account_review_update',
    { decision: 'APPROVED' },
    { decision: 'APPROVED', type: 'accountReview' }
  ],
  [
    'account_alerts',
    {
      alert_info: {
        alert_description: 'D',
        alert_severity: 'WARNING',
        alert_status: 'ACTIVE',
        alert_type: 'T'
      },
      entity_id: 1,
      entity_type: 'BUSINESS'
    },
    {
      alertType: 'T',
      description: 'D',
      entityId: '1',
      entityType: 'BUSINESS',
      severity: 'WARNING',
      status: 'ACTIVE',
      type: 'accountAlert'
    }
  ],
  [
    'business_capability_update',
    { max_daily_conversations_per_business: 'TIER_10K', max_phone_numbers_per_waba: 25 },
    { maxPhoneNumbersPerAccount: 25, messagingLimit: 'TIER_10K', type: 'businessCapability' }
  ]
]

describe('account webhooks', () => {
  it.each(cases)('parses %s', (field, value, expected) => {
    const events = parse(field, value)
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      businessAccountId: 'WABA_ID',
      raw: value,
      timestamp: date,
      ...expected
    })
  })

  it.each([...new Set(cases.map(([field]) => field)), 'user_preferences', 'new_field'])(
    'returns %s as unknown when it lacks the expected content',
    (field) => {
      expect(parse(field, { other: 1 })).toMatchObject([
        { field, raw: { other: 1 }, type: 'unknown' }
      ])
      expect(parse(field, null)).toMatchObject([{ field, raw: {}, type: 'unknown' }])
    }
  )

  it('parses the marketing preferences of several users', () => {
    const value = {
      contacts: [{ profile: { name: 'N' }, user_id: 'US.1' }],
      metadata: { display_phone_number: '15550000000', phone_number_id: 'PHONE_ID' },
      user_preferences: [
        {
          category: 'marketing_messages',
          detail: 'D',
          timestamp: 1_700_000_000,
          user_id: 'US.1',
          value: 'stop'
        },
        { user_id: 'US.2', value: 'resume' }
      ]
    }
    expect(parse('user_preferences', value)).toMatchObject([
      {
        category: 'marketing_messages',
        details: 'D',
        phoneNumberId: 'PHONE_ID',
        preference: 'stop',
        timestamp: date,
        type: 'userPreference',
        user: { name: 'N', userId: 'US.1' }
      },
      { preference: 'resume', user: { name: undefined, userId: 'US.2' } }
    ])
  })
})
