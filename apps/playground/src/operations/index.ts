import type { Operation } from './define'

import * as administration from './administration'
import * as messages from './messages'

interface OperationGroup {
  name: string
  operations: Operation[]
}

const groups: OperationGroup[] = [
  { name: 'Messages', operations: messages.contentMessages },
  { name: 'Interactive messages', operations: messages.interactiveMessages },
  { name: 'Template messages', operations: messages.templateMessages },
  { name: 'Products', operations: messages.productMessages },
  { name: 'Conversation', operations: messages.conversationActions },
  { name: 'Media', operations: administration.media },
  { name: 'Templates', operations: administration.templates },
  { name: 'Account', operations: administration.account },
  { name: 'Flows', operations: administration.flows },
  { name: 'Phone numbers', operations: administration.phoneNumbers },
  { name: 'Business profile', operations: administration.profile },
  { name: 'QR codes', operations: administration.qrCodes },
  { name: 'Blocked users', operations: administration.blockedUsers },
  { name: 'Webhook subscriptions', operations: administration.subscriptions },
  { name: 'Tokens', operations: administration.tokens }
]

const operations = groups.flatMap((group) => group.operations)

function findOperation(id: string): Operation | undefined {
  return operations.find((operation) => operation.id === id)
}

/** The name of an operation outside its group, where "Create" would not tell what it creates. */
function getHeading(operation: Operation): string {
  const group = groups.find((item) => item.operations.includes(operation))
  return operation.resource === 'messages' || group === undefined
    ? operation.title
    : `${group.name}: ${operation.title.toLowerCase().replace('json', 'JSON').replace('pin', 'PIN').replace('url', 'URL')}`
}

export { findOperation, getHeading, groups, operations }
export type { OperationGroup }
