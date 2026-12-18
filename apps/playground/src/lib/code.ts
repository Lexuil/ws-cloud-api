import type { WebhookEvent } from 'ws-cloud-api/webhooks'

import type { Operation } from '@/operations/define'

import type { Exchange } from './trace'

import { isData } from './data'
import { HIDDEN } from './trace'

/** The code is shown in a narrow column. */
const MAX_WIDTH = 44

function quote(text: string): string {
  const escaped = text.replaceAll('\\', '\\\\').replaceAll("'", "\\'").replaceAll('\n', '\\n')
  return `'${escaped}'`
}

function formatKey(key: string): string {
  return /^[A-Za-z_$][\w$]*$/.test(key) ? key : quote(key)
}

/** Writes a value as a TypeScript literal. */
function formatLiteral(value: unknown, indent = '', offset = 0): string {
  if (typeof value === 'string') {
    return quote(value)
  }
  if (value instanceof Blob) {
    return 'file'
  }
  const isArray = Array.isArray(value)
  if (!isArray && !isData(value)) {
    return String(value)
  }

  const next = `${indent}  `
  const items = isArray
    ? value.map((item) => formatLiteral(item, next))
    : Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .map(([key, item]) => {
          const text = formatLiteral(item, next, key.length + 2)
          return text === key ? key : `${formatKey(key)}: ${text}`
        })
  const [open, close] = isArray ? ['[', ']'] : ['{', '}']
  if (items.length === 0) {
    return `${open}${close}`
  }
  const inline = isArray ? `[${items.join(', ')}]` : `{ ${items.join(', ')} }`
  return !inline.includes('\n') && inline.length + indent.length + offset <= MAX_WIDTH
    ? inline
    : `${open}\n${items.map((item) => next + item).join(',\n')}\n${indent}${close}`
}

function findFile(value: unknown): Blob | undefined {
  if (value instanceof Blob) {
    return value
  }
  const children = Array.isArray(value) ? value : isData(value) ? Object.values(value) : []
  return children.map(findFile).find((file) => file !== undefined)
}

const resultUse: Partial<Record<string, string>> = {
  'media.upload': 'result.value.mediaId',
  'uploads.create': 'result.value.handle'
}

function getResultUse({ id, resource, target }: Operation): string | undefined {
  if (resource === 'messages') {
    return target === undefined ? undefined : 'result.value.messageId'
  }
  return id.startsWith('tokens.') && id !== 'tokens.inspect'
    ? 'result.value.expiresAt'
    : (resultUse[id] ?? 'result.value')
}

interface Snippet {
  call: string
  /** The call with its imports and its client. */
  file: string
}

/** Writes the code that does the same as the form. */
function createSnippet(
  operation: Operation,
  args: unknown[],
  options: { isValidated: boolean }
): Snippet {
  const file = findFile(args)
  const filename = file instanceof File ? file.name : 'file'
  // The parameters at the end can be left out.
  const last = args.findLastIndex((value) => value !== undefined)
  const prefix = `const result = await whatsapp.${operation.id}(`
  const call = args
    .slice(0, last + 1)
    .map((value) => formatLiteral(value, '', prefix.length))
    .join(', ')
  const value = getResultUse(operation)

  const setup = [
    ...(file === undefined ? [] : ["import { openAsBlob } from 'node:fs'"]),
    "import { WhatsAppClient } from 'ws-cloud-api'",
    ...(options.isValidated ? ["import { schemas } from 'ws-cloud-api/arktype'"] : []),
    '',
    '// Reads WS_TOKEN, WS_PHONE_NUMBER_ID and the other variables.',
    `const whatsapp = WhatsAppClient.fromEnv(${options.isValidated ? '{ schemas }' : ''})`
  ]
  const body = [
    ...(file === undefined
      ? []
      : [`const file = await openAsBlob(${quote(filename)}, { type: ${quote(file.type)} })`, '']),
    `${prefix}${call})`,
    '',
    'if (result.isErr()) {',
    '  console.error(result.error.code, result.error.message)',
    ...(value === undefined ? ['}'] : ['} else {', `  console.log(${value})`, '}'])
  ]
  return { call: body.join('\n'), file: [...setup, '', ...body].join('\n') }
}

function shellQuote(text: string): string {
  return `'${text.replaceAll("'", String.raw`'\''`)}'`
}

/** Writes a request for a terminal. The token comes from a variable. */
function createCurl({ body, headers, method, url }: Exchange): string {
  const lines = [`curl -X ${method} ${shellQuote(url)}`]
  for (const [name, value] of Object.entries(headers)) {
    lines.push(
      value.includes(HIDDEN)
        ? `-H "${name}: ${value.replace(HIDDEN, '$WS_TOKEN')}"`
        : `-H ${shellQuote(`${name}: ${value}`)}`
    )
  }
  if (body.kind === 'json') {
    lines.push(`-d ${shellQuote(JSON.stringify(body.value, undefined, 2))}`)
  } else if (body.kind === 'form') {
    const flag = body.isMultipart ? '--form-string' : '--data-urlencode'
    for (const [name, value] of body.entries) {
      lines.push(
        value instanceof File
          ? `-F ${shellQuote(`${name}=@${value.name};type=${value.type}`)}`
          : `${flag} ${shellQuote(`${name}=${value}`)}`
      )
    }
  } else if (body.kind === 'file') {
    lines.push("--data-binary '@file'")
  }
  return lines.join(' \\\n  ')
}

const contentUse: Partial<Record<string, string>> = {
  addressReply: 'event.content.values',
  audio: 'event.content.mediaId',
  buttonReply: 'event.content.id',
  contacts: 'event.content.contacts',
  document: 'event.content.mediaId',
  flowReply: 'event.content.data',
  image: 'event.content.mediaId',
  listReply: 'event.content.id',
  location: 'event.content.latitude, event.content.longitude',
  order: 'event.content.products',
  reaction: 'event.content.messageId, event.content.emoji',
  templateButton: 'event.content.payload',
  text: 'event.content.text',
  video: 'event.content.mediaId'
}

function createCondition(event: WebhookEvent): { condition: string; use: string } {
  if (event.type === 'message') {
    const { type } = event.content
    return {
      condition: `event.type === 'message' && event.content.type === '${type}'`,
      use: `event.from.userId, ${contentUse[type] ?? 'event.content'}`
    }
  }
  if (event.type === 'status') {
    return event.status === 'failed'
      ? {
          condition: "event.type === 'status' && event.status === 'failed'",
          use: 'event.messageId, event.errors'
        }
      : { condition: "event.type === 'status'", use: 'event.messageId, event.status' }
  }
  return {
    condition: `event.type === '${event.type}'`,
    use: event.type === 'unknown' ? 'event.field, event.raw' : 'event'
  }
}

/** Writes the code that handles some events. */
function createWebhookSnippet(events: WebhookEvent[]): string {
  const handlers = new Map(
    events.map(createCondition).map(({ condition, use }) => [condition, use])
  )
  return [
    "import { parseWebhook } from 'ws-cloud-api/webhooks'",
    '',
    '// Check the signature with `verifySignature` before this.',
    'for (const event of parseWebhook(JSON.parse(rawBody))) {',
    ...[...handlers].flatMap(([condition, use]) => [
      `  if (${condition}) {`,
      `    console.log(${use})`,
      '  }'
    ]),
    '}'
  ].join('\n')
}

export { createCurl, createSnippet, createWebhookSnippet, formatLiteral }
export type { Snippet }
