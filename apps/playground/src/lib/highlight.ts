type Language = 'ts' | 'json' | 'bash'
type TokenKind = 'plain' | 'string' | 'key' | 'number' | 'keyword' | 'comment'

interface Token {
  kind: TokenKind
  text: string
}

const patterns: Record<Language, RegExp> = {
  bash: /(?<string>'(?:[^']|'\\'')*'|"[^"]*")|(?<keyword>^curl\b|(?<=\s)--?[\w-]+)/gm,
  json: /(?<key>"(?:[^"\\]|\\.)*"(?=\s*:))|(?<string>"(?:[^"\\]|\\.)*")|(?<number>(?<![\w/.-])-?\d[\d.]*(?![\w/.]))|(?<keyword>\b(?:true|false|null|undefined)\b)/g,
  ts: /(?<comment>\/\/.*)|(?<string>'(?:[^'\\]|\\.)*')|(?<keyword>\b(?:import|from|const|await|new|if|else|for|of|true|false|return)\b)|(?<number>(?<![\w$])-?\d[\d.]*\b)|(?<key>\b[\w$]+(?=:))/g
}

/** A small highlighter. The playground only shows code that it writes itself. */
function highlight(text: string, language: Language): Token[] {
  const tokens: Token[] = []
  let end = 0
  for (const match of text.matchAll(patterns[language])) {
    const kind = (['comment', 'key', 'string', 'number', 'keyword'] as const).find(
      (name) => match.groups?.[name] !== undefined
    )
    if (match.index > end) {
      tokens.push({ kind: 'plain', text: text.slice(end, match.index) })
    }
    tokens.push({ kind: kind ?? 'plain', text: match[0] })
    end = match.index + match[0].length
  }
  tokens.push({ kind: 'plain', text: text.slice(end) })
  return tokens
}

export { highlight }
export type { Language, TokenKind }
