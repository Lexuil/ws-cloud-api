import { err, ok } from 'neverthrow'

import type { AsyncResult } from './http'

import { asRecord, asString } from './guards'

interface Cursors {
  /** Cursor of the next page. Missing on the last one. */
  after?: string
  /** Cursor of the previous page. Missing on the first one. */
  before?: string
}

/** Meta sends both cursors on every page. Only the links tell whether there are more. */
function parseCursors(value: unknown): Cursors {
  const paging = asRecord(value)
  const cursors = asRecord(paging['cursors'])
  return {
    after: paging['next'] === undefined ? undefined : asString(cursors['after']),
    before: paging['previous'] === undefined ? undefined : asString(cursors['before'])
  }
}

/** Requests pages until the last one. Fails when any of them fails. */
async function collectPages<T>(
  getPage: (after: string | undefined) => AsyncResult<{ items: T[]; after?: string }>
): AsyncResult<T[]> {
  const items: T[] = []
  const seen = new Set<string>()
  let after: string | undefined = undefined

  for (;;) {
    const page: Awaited<ReturnType<typeof getPage>> = await getPage(after)
    if (page.isErr()) {
      return err(page.error)
    }
    items.push(...page.value.items)
    ;({ after } = page.value)
    // A repeated cursor would never end.
    if (after === undefined || seen.has(after)) {
      return ok(items)
    }
    seen.add(after)
  }
}

export { collectPages, parseCursors }
export type { Cursors }
