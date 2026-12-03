import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vite-plus/test'

import * as flowsEndpoint from '@/flows-endpoint'
import * as arktype from '@/schemas/arktype'
import * as webhooks from '@/webhooks'

import { makeClient, mockFetch } from '../helpers'

const root = new URL('../../../', import.meta.url)
const docs = new URL('../../apps/docs/src/', root)
const skill = readFileSync(new URL('skills/ws-cloud-api/SKILL.md', root), 'utf8').replaceAll(
  'whatsapp.',
  ''
)

function findAll(pattern: RegExp): string[] {
  return [...new Set([...skill.matchAll(pattern)].map((match) => match[1] ?? ''))]
}

describe('skill of the package', () => {
  const client = makeClient(mockFetch())
  const resources = Object.keys(client).filter((key) => key !== 'http' && key !== 'options')

  it('only mentions methods that exist', () => {
    const names = findAll(/(?<!\/)\b([a-z][A-Za-z]+\.[a-z][A-Za-z]+)\b/g).filter((name) =>
      resources.includes(name.split('.')[0] ?? '')
    )
    expect(names).toContain('messages.sendButtons')
    for (const name of names) {
      expect(client, name).toHaveProperty(name, expect.any(Function))
    }
  })

  it('lists every resource', () => {
    const line = skill.split('\n').find((text) => text.startsWith('- The resources are'))
    expect(resources.length).toBeGreaterThan(5)
    for (const resource of resources) {
      expect(line).toContain(`\`${resource}\``)
    }
  })

  it('only mentions functions that the entry points export', () => {
    const exported = { ...arktype, ...flowsEndpoint, ...webhooks }
    const rows = findAll(/^\| `ws-cloud-api\/[a-z-]+`\s+\| ([^|]+)/gm).join(' ')
    const names = [...rows.matchAll(/`([a-zA-Z]+)`/g)]
      .map((match) => match[1] ?? '')
      .filter((name) => name !== 'arktype')
    expect(names.toSorted()).toEqual(Object.keys(exported).toSorted())
  })

  it('links every page of the docs that explains the library', () => {
    const pages = findAll(/ws-cloud-api\.lexuil\.com\/([a-z/-]+\.md)/g)
    for (const page of pages) {
      expect(existsSync(new URL(page, docs)), page).toBe(true)
    }
    const sources = readdirSync(docs, { encoding: 'utf8', recursive: true })
      .map((file) => file.replaceAll('\\', '/'))
      .filter((file) => file.endsWith('.md'))
    const others = new Set(['index.md', 'getting-started.md', 'agents.md'])
    expect(pages.toSorted()).toEqual(sources.filter((file) => !others.has(file)).toSorted())
  })
})
