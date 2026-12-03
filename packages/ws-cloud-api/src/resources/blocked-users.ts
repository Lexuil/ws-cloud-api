import { err } from 'neverthrow'

import type { ErrorDetails } from '@/core/errors'
import type { AsyncResult, HttpClient, RequestOptions } from '@/core/http'
import type { Cursors, PageInput } from '@/core/pagination'

import { parseErrorDetails } from '@/core/errors'
import { asRecord, asRecords, asString } from '@/core/guards'
import { collectPages, parsePage } from '@/core/pagination'

const LIST_ALL_PAGE_SIZE = 100

/** A user, by phone number with country code or by business-scoped user ID (BSUID). */
type UserToBlock = { phone: string; userId?: never } | { userId: string; phone?: never }

interface BlockedUser {
  /** Present when the user was blocked by phone number. */
  waId?: string
  /** Present when the user was blocked by BSUID. */
  userId?: string
}

interface BlockResult {
  /** The users that were blocked or unblocked. `input` is the value that you sent. */
  succeeded: (BlockedUser & { input?: string })[]
  /** The users that were not, and why. */
  failed: { input?: string; errors: ErrorDetails[] }[]
}

interface BlockedUserPage extends Cursors {
  users: BlockedUser[]
}

function parseBlockResult(body: unknown): BlockResult {
  const result = asRecord(asRecord(body)['block_users'])
  return {
    failed: asRecords(result['failed_users']).map((user) => ({
      errors: parseErrorDetails(user['errors']),
      input: asString(user['input'])
    })),
    succeeded: [...asRecords(result['added_users']), ...asRecords(result['removed_users'])].map(
      (user) => ({
        input: asString(user['input']),
        userId: asString(user['user_id']),
        waId: asString(user['wa_id'])
      })
    )
  }
}

function hasBlockResult(body: unknown): boolean {
  const { failed, succeeded } = parseBlockResult(body)
  return failed.length + succeeded.length > 0
}

/** @see https://developers.facebook.com/documentation/business-messaging/whatsapp/block-users */
class BlockedUsersResource {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  /** Returns one page of the users blocked by the phone number. */
  async list(input: PageInput = {}, options: RequestOptions = {}): AsyncResult<BlockedUserPage> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json<{ data?: unknown[]; paging?: unknown }>({
      ...options,
      method: 'GET',
      path: `/${phoneNumberId.value}/block_users`,
      query: { after: input.after, before: input.before, limit: input.limit }
    })
    return result
      .andThen((response) => parsePage(response))
      .map(({ after, before, items }) => ({
        after,
        before,
        users: asRecords(items).map((user) => ({
          userId: asString(user['user_id']),
          waId: asString(user['wa_id'])
        }))
      }))
  }

  /** Returns the blocked users of all the pages. Fails when any page fails. */
  async listAll(options: RequestOptions = {}): AsyncResult<BlockedUser[]> {
    return collectPages(async (after) => {
      const page = await this.list({ after, limit: LIST_ALL_PAGE_SIZE }, options)
      return page.map(({ users, after: next }) => ({ after: next, items: users }))
    })
  }

  /**
   * Blocks up to 1,000 users that wrote to you in the last 24 hours. They cannot write to you, and
   * you cannot write to them.
   *
   * It can work for some users and not for others: check `failed`.
   */
  async block(users: UserToBlock[], options?: RequestOptions): AsyncResult<BlockResult> {
    return this.change('POST', users, options)
  }

  /** Unblocks up to 1,000 users. It can fail for some of them: check `failed`. */
  async unblock(users: UserToBlock[], options?: RequestOptions): AsyncResult<BlockResult> {
    return this.change('DELETE', users, options)
  }

  private async change(
    method: 'POST' | 'DELETE',
    users: UserToBlock[],
    options: RequestOptions = {}
  ): AsyncResult<BlockResult> {
    const phoneNumberId = this.http.phoneNumberId
    if (phoneNumberId.isErr()) {
      return err(phoneNumberId.error)
    }
    const result = await this.http.json({
      ...options,
      body: {
        block_users: users.map(({ phone, userId }) =>
          phone === undefined ? { user_id: userId } : { user: phone }
        ),
        messaging_product: 'whatsapp'
      },
      // Meta reports the users that worked next to the error of the others.
      hasResult: hasBlockResult,
      method,
      path: `/${phoneNumberId.value}/block_users`
    })
    return result.map(({ data }) => parseBlockResult(data))
  }
}

export { BlockedUsersResource }
export type { BlockedUser, BlockedUserPage, BlockResult, UserToBlock }
