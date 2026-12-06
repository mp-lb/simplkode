/**
 * How well `text` matches a lowercased query, higher is better: exact,
 * prefix, word prefix, substring, then every word present. 0 is no match.
 */
export function getTextMatchScore(text: string, query: string): number {
  const value = text.toLowerCase()
  if (!value) return 0
  if (value === query) return 5
  if (value.startsWith(query)) return 4
  if (value.split(/[^a-z0-9]+/).some((word) => word.startsWith(query))) return 3
  if (value.includes(query)) return 2
  const words = query.split(/\s+/)

  return words.length > 1 && words.every((word) => value.includes(word)) ? 1 : 0
}
