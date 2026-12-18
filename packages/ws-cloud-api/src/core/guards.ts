type UnknownRecord = Record<string, unknown>

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asRecord(value: unknown): UnknownRecord {
  return isRecord(value) ? value : {}
}

function asRecords(value: unknown): UnknownRecord[] {
  return Array.isArray(value) ? value.filter(isRecord) : []
}

/** Meta sends some identifiers as numbers. Empty strings count as missing. */
function asString(value: unknown): string | undefined {
  if (typeof value === 'number') {
    return String(value)
  }
  return typeof value === 'string' && value !== '' ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  const number = typeof value === 'string' && value !== '' ? Number(value) : value
  return typeof number === 'number' && Number.isFinite(number) ? number : undefined
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined
}

/** Meta sends Unix timestamps in seconds, as numbers or strings. */
function asDate(value: unknown): Date | undefined {
  const seconds = asNumber(value)
  return seconds === undefined ? undefined : new Date(seconds * 1000)
}

export { asBoolean, asDate, asNumber, asRecord, asRecords, asString, isRecord }
export type { UnknownRecord }
