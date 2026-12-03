import type { Result } from 'neverthrow'

import { err, ok } from 'neverthrow'

import type { ValidationError } from './errors'
import type { StandardSchemaV1 } from './standard-schema'

function formatPath(issue: StandardSchemaV1.Issue): string {
  const path = issue.path?.map((segment) =>
    String(typeof segment === 'object' ? segment.key : segment)
  )
  return path === undefined || path.length === 0 ? '(root)' : path.join('.')
}

/** Validates a value with any Standard Schema. The message names the fields but not their values. */
async function validate<Output>(
  schema: StandardSchemaV1<unknown, Output>,
  value: unknown
): Promise<Result<Output, ValidationError>> {
  const result = await schema['~standard'].validate(value)

  if (result.issues === undefined) {
    return ok(result.value)
  }

  const fields = [...new Set(result.issues.map(formatPath))].join(', ')
  return err({
    code: 'VALIDATION_ERROR',
    issues: result.issues,
    message: `Invalid data in: ${fields}`
  })
}

export { validate }
