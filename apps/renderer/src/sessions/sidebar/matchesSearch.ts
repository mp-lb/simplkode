/**
 * Whether `texts` (a chat's title, notes and so on) match a search: every
 * word of it appears in one of them, ignoring case. An empty search matches.
 */
export function matchesSearch(
  texts: ReadonlyArray<string | null | undefined>,
  search: string
): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = texts.join("\n").toLowerCase()

  return words.every((word) => haystack.includes(word))
}
