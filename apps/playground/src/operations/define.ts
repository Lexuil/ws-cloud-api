import type { AsyncResult, WhatsAppClient } from 'ws-cloud-api'

import type { Data } from '@/lib/data'

/** Lists that the playground can read from the account to fill a field. */
type Lookup = 'templates' | 'flows' | 'qrCodes' | 'receivedMessages'

interface FieldBase {
  /** Path in the input, such as `text` or `changes.name`. */
  key: string
  label: string
  hint?: string
  optional?: boolean
  /** Only shows the field when its parent already has this key. */
  when?: string
}

type Field = FieldBase &
  (
    | {
        kind: 'text'
        multiline?: boolean
        /** Limit that Meta documents. It is shown, not enforced. */
        max?: number
        placeholder?: string
        lookup?: Lookup
        mono?: boolean
      }
    | { kind: 'number' }
    | { kind: 'switch' }
    | { kind: 'select'; options: readonly string[] }
    /** Several values of a closed list. */
    | { kind: 'choices'; options: readonly string[] }
    /** Several free texts. */
    | { kind: 'texts'; itemLabel: string; maxItems?: number }
    /** A link or the ID of an uploaded file. */
    | { kind: 'media' }
    /** The header of an interactive message. */
    | { kind: 'header' }
    | { kind: 'file'; accept?: string }
    | { kind: 'json'; rows?: number }
    | { kind: 'list'; itemLabel: string; maxItems?: number; fields: Field[] }
  )

/** `write` changes something, and `danger` is hard to undo or stops a service. */
type Risk = 'read' | 'write' | 'danger'

/**
 * Who receives a message:
 *
 * - `message`: a phone number or a user ID, with an optional reply.
 * - `user`: a phone number or a user ID.
 * - `phone`: only a phone number.
 */
type Target = 'message' | 'user' | 'phone'

interface Example {
  name: string
  input: Data
}

interface Operation {
  /** Such as `messages.sendText`. */
  id: string
  resource: Resource
  method: string
  title: string
  summary: string
  /** What to know before running it. */
  note?: string
  risk: Risk
  docs: string
  target?: Target
  /** Why it cannot run in a browser. It only works in the simulator. */
  serverOnly?: string
  fields: Field[]
  /** The first one fills the form. */
  examples: Example[]
  /** What the phone shows while you write. */
  preview?: 'message' | 'template'
  getArguments: (input: Data) => unknown[]
  run: (client: WhatsAppClient, args: unknown[]) => AsyncResult<unknown>
}

type Resource = {
  [Key in keyof WhatsAppClient]: WhatsAppClient[Key] extends (...args: never[]) => unknown
    ? never
    : Key
}[keyof WhatsAppClient]

type Method<R extends Resource> = keyof WhatsAppClient[R] & string

type Arguments<R extends Resource, M extends Method<R>> = WhatsAppClient[R][M] extends (
  ...args: infer Args
) => unknown
  ? Args
  : never

type Details = Pick<Operation, 'title' | 'summary' | 'docs'> &
  Partial<Pick<Operation, 'note' | 'risk' | 'serverOnly' | 'preview' | 'fields'>>

type Examples<Input> = Record<string, Input>

/** The input of a message without its target, which has its own form. */
type MessageInput<M extends Method<'messages'>> = Arguments<'messages', M>[0] extends infer Input
  ? Input extends unknown
    ? Omit<Input, 'to' | 'recipient' | 'replyTo' | 'callbackData'>
    : never
  : never

const DOCS = 'https://developers.facebook.com/documentation/business-messaging/whatsapp'

function build(
  resource: Resource,
  method: string,
  details: Details & Pick<Operation, 'getArguments' | 'target'> & { examples?: Examples<object> }
): Operation {
  return {
    fields: [],
    risk: 'write',
    ...details,
    docs: details.docs.startsWith('https://') ? details.docs : `${DOCS}/${details.docs}`,
    examples: Object.entries(details.examples ?? {}).map(([name, input]) => ({
      input: { ...input },
      name
    })),
    id: `${resource}.${method}`,
    method,
    resource,
    run: async (client, args) => {
      // The form can be incomplete on purpose, and the library or Meta reject it.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      const target = client[resource] as unknown as Record<
        string,
        (...values: unknown[]) => AsyncResult<unknown>
      >
      return target[method](...args)
    }
  }
}

/** A message. Its examples do not have the target. */
function message<M extends Method<'messages'>>(
  method: M,
  details: Details & { target?: Target; examples: Examples<MessageInput<M>> }
): Operation {
  return build('messages', method, {
    preview: 'message',
    target: 'message',
    ...details,
    getArguments: (input) => [input]
  })
}

/** A method whose only parameter is the form. */
function withInput<R extends Resource, M extends Method<R>>(
  resource: R,
  method: M,
  details: Details & { examples: Examples<NonNullable<Arguments<R, M>[0]> & object> }
): Operation {
  return build(resource, method, { ...details, getArguments: (input) => [input] })
}

/** A method without parameters. */
function withoutInput<R extends Resource>(
  resource: R,
  method: Method<R>,
  details: Details
): Operation {
  return build(resource, method, { ...details, getArguments: () => [] })
}

/** A method with several parameters, which `args` takes from the form. */
function withArguments<R extends Resource, M extends Method<R>, Input extends object>(
  resource: R,
  method: M,
  details: Details & {
    examples: Examples<Input>
    args: (input: NoInfer<Input>) => [...Arguments<R, M>]
  }
): Operation {
  return build(resource, method, {
    ...details,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- See `build`.
    getArguments: (input) => details.args(input as Input)
  })
}

export { message, withArguments, withInput, withoutInput }
export type { Example, Field, Lookup, Operation, Risk, Target }
