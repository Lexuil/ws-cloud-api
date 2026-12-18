import type { Result } from 'neverthrow'

import type { ValidationError } from '@/core/errors'
import type { StandardSchemaV1 } from '@/core/standard-schema'

import { validate } from '@/core/validation'

import type { FlowReplyContent } from './types'

/** Validates the answers of a Flow and gives them a type, with any Standard Schema library. */
async function parseFlowReply<Output>(
  content: FlowReplyContent,
  schema: StandardSchemaV1<unknown, Output>
): Promise<Result<Output, ValidationError>> {
  return validate(schema, content.data)
}

export { parseFlowReply }
