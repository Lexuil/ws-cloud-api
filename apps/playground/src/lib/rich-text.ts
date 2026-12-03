type Style = 'plain' | 'bold' | 'italic' | 'strike' | 'code' | 'link'

interface Segment {
  style: Style
  text: string
}

const PATTERN =
  /```(?<code>[\s\S]+?)```|`(?<inline>[^`\n]+)`|(?<link>https?:\/\/[^\s]+)|(?<![\w*])\*(?<bold>[^*\n]+)\*(?![\w*])|(?<![\w_])_(?<italic>[^_\n]+)_(?![\w_])|(?<![\w~])~(?<strike>[^~\n]+)~(?![\w~])/g

/** Splits a text into the styles that WhatsApp shows. */
function parseRichText(text: string): Segment[] {
  const segments: Segment[] = []
  let end = 0

  for (const match of text.matchAll(PATTERN)) {
    if (match.index > end) {
      segments.push({ style: 'plain', text: text.slice(end, match.index) })
    }
    const { bold, code, inline, italic, link, strike } = match.groups ?? {}
    const found: [Style, string | undefined][] = [
      ['bold', bold],
      ['code', code ?? inline],
      ['italic', italic],
      ['link', link],
      ['strike', strike]
    ]
    const [style, content] = found.find(([, value]) => value !== undefined) ?? ['plain', match[0]]
    segments.push({ style, text: content ?? '' })
    end = match.index + match[0].length
  }
  if (end < text.length) {
    segments.push({ style: 'plain', text: text.slice(end) })
  }
  return segments
}

export { parseRichText }
export type { Segment }
