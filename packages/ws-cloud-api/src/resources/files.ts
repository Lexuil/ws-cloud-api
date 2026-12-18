import type { Result } from 'neverthrow'

import { err, ok } from 'neverthrow'

import type { ValidationError } from '@/core/errors'

const FILE_TIMEOUT_MS = 120_000

function requireFileType(file: Blob): Result<string, ValidationError> {
  if (file.type !== '') {
    return ok(file.type)
  }
  const message = 'The file has no MIME type'
  return err({ code: 'VALIDATION_ERROR', issues: [{ message, path: ['file', 'type'] }], message })
}

function getFilename(file: Blob, filename: string | undefined): string {
  return filename ?? (file instanceof File ? file.name : 'file')
}

export { FILE_TIMEOUT_MS, getFilename, requireFileType }
