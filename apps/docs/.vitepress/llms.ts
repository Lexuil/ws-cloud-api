import type { DefaultTheme, SiteConfig } from 'vitepress'

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const SITE_URL = 'https://ws-cloud-api.lexuil.com'
const HOME = 'index.md'
const FRONTMATTER = /^---\n(?<data>[\s\S]*?)\n---\n+/

interface Page {
  title: string
  path: string
  description: string
  content: string
}

interface Section {
  title: string
  pages: Page[]
}

/** The home has no text of its own, so its version in Markdown is the list of pages. */
function getMarkdownPath(page: string): string {
  return page === HOME ? 'llms.txt' : page
}

/** Makes the links work outside the site, and point to the pages in Markdown. */
function toPortable(markdown: string, page: string): string {
  return markdown
    .replaceAll(/!\[(?<alt>[^\]]*)\]\([^)]*\)/g, '(Screenshot: $<alt>)')
    .replaceAll(/\]\((?<link>\.{1,2}\/[^)]*)\)/g, (_match, link: string) => {
      const { pathname, hash } = new URL(link, `${SITE_URL}/${page}`)
      return `](${SITE_URL}${pathname.endsWith('/') ? `${pathname}index` : pathname}.md${hash})`
    })
}

async function readPage(srcDir: string, title: string, link: string): Promise<Page> {
  const page = `${link.slice(1)}${link.endsWith('/') ? 'index' : ''}.md`
  const source = await readFile(path.join(srcDir, page), 'utf8')
  const data = FRONTMATTER.exec(source)?.groups?.['data']
  const description = /^description: (?<text>.+)$/m.exec(data ?? '')?.groups?.['text']
  if (description === undefined) {
    throw new Error(`${page} needs a description in its frontmatter`)
  }
  return {
    content: toPortable(source.replace(FRONTMATTER, ''), page).trimEnd(),
    description: description.replaceAll(/^'|'$/g, ''),
    path: page,
    title
  }
}

/** Writes each page in Markdown, `llms.txt` and `llms-full.txt`. See https://llmstxt.org */
async function writeMarkdownDocs(config: SiteConfig<DefaultTheme.Config>): Promise<void> {
  const { outDir, pages: sources, site, srcDir } = config
  const { sidebar } = site.themeConfig
  if (!Array.isArray(sidebar)) {
    throw new TypeError('The sidebar must be a list of sections')
  }
  const sections: Section[] = await Promise.all(
    sidebar.map(async ({ items = [], text = '' }) => ({
      pages: await Promise.all(
        items.map(async (item) => readPage(srcDir, item.text ?? '', item.link ?? ''))
      ),
      title: text
    }))
  )
  const pages = sections.flatMap((section) => section.pages)
  const missing = sources.filter(
    (source) => source !== HOME && !pages.some((page) => page.path === source)
  )
  if (missing.length > 0) {
    throw new Error(`These pages are not in the sidebar: ${missing.join(', ')}`)
  }

  const intro = `# ws-cloud-api

> Typed TypeScript client for the WhatsApp Cloud API: messages, templates, Flows, webhooks and administration.`
  const index = sections.map(({ pages: items, title }) => {
    const links = items.map(
      (page) => `- [${page.title}](${SITE_URL}/${page.path}): ${page.description}`
    )
    return `## ${title}\n\n${links.join('\n')}`
  })
  const files = [
    ...pages.map((page) => ({ content: page.content, path: page.path })),
    {
      content: [
        intro,
        `All the pages in one file: ${SITE_URL}/llms-full.txt`,
        'These docs are about version 1.0, whose API is different from the one of 0.19.',
        ...index
      ].join('\n\n'),
      path: 'llms.txt'
    },
    {
      content: [
        intro,
        ...pages.map((page) => `---\n\nSource: ${SITE_URL}/${page.path}\n\n${page.content}`)
      ].join('\n\n'),
      path: 'llms-full.txt'
    }
  ]
  await Promise.all(
    files.map(async (file) => {
      const target = path.join(outDir, file.path)
      await mkdir(path.dirname(target), { recursive: true })
      await writeFile(target, `${file.content}\n`)
    })
  )
}

export { getMarkdownPath, writeMarkdownDocs }
