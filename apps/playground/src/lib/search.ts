/** Ignores capital letters, accents and the separators of names such as `order_shipped`. */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replaceAll(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replaceAll(/[_\s-]+/g, ' ')
    .trim()
}

/** Checks that every word of the query is in the texts, in any order. */
function matchesQuery(query: string, texts: (string | undefined)[]): boolean {
  const content = normalize(texts.filter((text) => text !== undefined).join(' '))
  return normalize(query)
    .split(' ')
    .every((word) => content.includes(word))
}

export { matchesQuery }
