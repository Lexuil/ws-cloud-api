type Data = Record<string, unknown>

function isData(value: unknown): value is Data {
  return (
    typeof value === 'object' && value !== null && !Array.isArray(value) && !(value instanceof Blob)
  )
}

function asData(value: unknown): Data {
  return isData(value) ? value : {}
}

function asList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function asText(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

/** Reads a value by its path, such as `changes.name`. */
function getPath(value: unknown, path: string): unknown {
  let current = value
  for (const key of path.split('.')) {
    current = asData(current)[key]
  }
  return current
}

/** Returns a copy with the value changed. `undefined` removes the key. */
function setPath(value: unknown, path: string, next: unknown): Data {
  const [key, ...rest] = path.split('.')
  const copy = { ...asData(value) }
  const child = rest.length === 0 ? next : setPath(copy[key], rest.join('.'), next)

  if (child === undefined || (rest.length > 0 && Object.keys(asData(child)).length === 0)) {
    return Object.fromEntries(Object.entries(copy).filter(([name]) => name !== key))
  }
  return { ...copy, [key]: child }
}

function formatBytes(bytes: number): string {
  if (bytes < 1000) {
    return `${bytes} B`
  }
  return bytes < 1_000_000
    ? `${(bytes / 1000).toFixed(1)} kB`
    : `${(bytes / 1_000_000).toFixed(1)} MB`
}

/** Prepares a value for a JSON view. Files and dates do not survive `JSON.stringify`. */
function toDisplayJson(value: unknown): string {
  const text = JSON.stringify(
    value,
    (_key, item: unknown) => {
      if (item instanceof Blob) {
        return `(file, ${item.type || 'unknown type'}, ${formatBytes(item.size)})`
      }
      return item instanceof Error ? `${item.name}: ${item.message}` : item
    },
    2
  )
  return text ?? 'undefined'
}

export { asData, asList, asText, formatBytes, getPath, isData, setPath, toDisplayJson }
export type { Data }
