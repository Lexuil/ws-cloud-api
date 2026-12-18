import { asDate, asNumber, asRecord, asRecords, asString, isRecord } from '@/core/guards'

import type { AccountEvent, AccountEventBase } from './types'

type Parser = (base: AccountEventBase) => AccountEvent | undefined

function parseTemplate({ raw }: AccountEventBase): {
  templateId?: string
  name?: string
  language?: string
} {
  return {
    language: asString(raw['message_template_language']),
    name: asString(raw['message_template_name']),
    templateId: asString(raw['message_template_id'])
  }
}

function parseTemplateStatus(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const { templateId, ...template } = parseTemplate(base)
  const status = asString(raw['event'])
  if (templateId === undefined || status === undefined) {
    return undefined
  }
  const { other_info: pause, rejection_info: rejection } = raw
  return {
    ...base,
    ...template,
    category: asString(raw['message_template_category']),
    disabledAt: asDate(asRecord(raw['disable_info'])['disable_date']),
    pause: isRecord(pause)
      ? { description: asString(pause['description']), title: asString(pause['title']) }
      : undefined,
    reason: asString(raw['reason']),
    rejection: isRecord(rejection)
      ? {
          reason: asString(rejection['reason']),
          recommendation: asString(rejection['recommendation'])
        }
      : undefined,
    status,
    templateId,
    type: 'templateStatus'
  }
}

function parseTemplateQuality(base: AccountEventBase): AccountEvent | undefined {
  const { templateId, ...template } = parseTemplate(base)
  const quality = asString(base.raw['new_quality_score'])
  return templateId === undefined || quality === undefined
    ? undefined
    : {
        ...base,
        ...template,
        previousQuality: asString(base.raw['previous_quality_score']),
        quality,
        templateId,
        type: 'templateQuality'
      }
}

function parseTemplateCategory(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const { templateId, ...template } = parseTemplate(base)
  const category = asString(raw['new_category'])
  return templateId === undefined || category === undefined
    ? undefined
    : {
        ...base,
        ...template,
        category,
        changesAt: asDate(raw['category_update_timestamp']),
        nextCategory: asString(raw['correct_category']),
        previousCategory: asString(raw['previous_category']),
        templateId,
        type: 'templateCategory'
      }
}

function parseFlow(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const flowId = asString(raw['flow_id'])
  const event = asString(raw['event'])
  return flowId === undefined || event === undefined
    ? undefined
    : {
        ...base,
        alertState: asString(raw['alert_state']),
        event,
        flowId,
        message: asString(raw['message']),
        previousStatus: asString(raw['old_status']),
        status: asString(raw['new_status']),
        type: 'flow',
        warning: asString(raw['warning'])
      }
}

function parsePhoneNumberName(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const decision = asString(raw['decision'])
  return decision === undefined
    ? undefined
    : {
        ...base,
        decision,
        displayPhoneNumber: asString(raw['display_phone_number']),
        name: asString(raw['requested_verified_name']),
        rejectionReason: asString(raw['rejection_reason']),
        type: 'phoneNumberName'
      }
}

function parsePhoneNumberQuality(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const event = asString(raw['event'])
  return event === undefined
    ? undefined
    : {
        ...base,
        displayPhoneNumber: asString(raw['display_phone_number']),
        event,
        // Meta is replacing the second field with the first one.
        limit:
          asString(raw['max_daily_conversations_per_business']) ?? asString(raw['current_limit']),
        previousLimit: asString(raw['old_limit']),
        type: 'phoneNumberQuality'
      }
}

function parseSecurity(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const event = asString(raw['event'])
  return event === undefined
    ? undefined
    : {
        ...base,
        displayPhoneNumber: asString(raw['display_phone_number']),
        event,
        requesterId: asString(raw['requester']),
        type: 'security'
      }
}

function parseAccountUpdate(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const event = asString(raw['event'])
  if (event === undefined) {
    return undefined
  }
  const ban = raw['ban_info']
  return {
    ...base,
    ban: isRecord(ban)
      ? { date: asString(ban['waba_ban_date']), state: asString(ban['waba_ban_state']) }
      : undefined,
    displayPhoneNumber: asString(raw['phone_number']),
    event,
    restrictions: asRecords(raw['restriction_info']).map((restriction) => ({
      expiresAt: asDate(restriction['expiration']),
      remediation: asString(restriction['remediation']),
      type: asString(restriction['restriction_type'])
    })),
    type: 'accountUpdate',
    violationType: asString(asRecord(raw['violation_info'])['violation_type'])
  }
}

function parseAccountReview(base: AccountEventBase): AccountEvent | undefined {
  const decision = asString(base.raw['decision'])
  return decision === undefined ? undefined : { ...base, decision, type: 'accountReview' }
}

function parseAccountAlert(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const alert = asRecord(raw['alert_info'])
  const alertType = asString(alert['alert_type'])
  return alertType === undefined
    ? undefined
    : {
        ...base,
        alertType,
        description: asString(alert['alert_description']),
        entityId: asString(raw['entity_id']),
        entityType: asString(raw['entity_type']),
        severity: asString(alert['alert_severity']),
        status: asString(alert['alert_status']),
        type: 'accountAlert'
      }
}

function parseBusinessCapability(base: AccountEventBase): AccountEvent | undefined {
  const { raw } = base
  const messagingLimit = asString(raw['max_daily_conversations_per_business'])
  const maxPhoneNumbersPerAccount = asNumber(raw['max_phone_numbers_per_waba'])
  const maxPhoneNumbersPerBusiness = asNumber(raw['max_phone_numbers_per_business'])
  return messagingLimit === undefined &&
    maxPhoneNumbersPerAccount === undefined &&
    maxPhoneNumbersPerBusiness === undefined
    ? undefined
    : {
        ...base,
        maxPhoneNumbersPerAccount,
        maxPhoneNumbersPerBusiness,
        messagingLimit,
        type: 'businessCapability'
      }
}

const parsers = new Map<string, Parser>([
  ['account_alerts', parseAccountAlert],
  ['account_review_update', parseAccountReview],
  ['account_update', parseAccountUpdate],
  ['business_capability_update', parseBusinessCapability],
  ['flows', parseFlow],
  ['message_template_quality_update', parseTemplateQuality],
  ['message_template_status_update', parseTemplateStatus],
  ['phone_number_name_update', parsePhoneNumberName],
  ['phone_number_quality_update', parsePhoneNumberQuality],
  ['security', parseSecurity],
  ['template_category_update', parseTemplateCategory]
])

/** Parses the changes that do not belong to a conversation. */
function parseAccountEvent(field: string, base: AccountEventBase): AccountEvent | undefined {
  return parsers.get(field)?.(base)
}

export { parseAccountEvent }
