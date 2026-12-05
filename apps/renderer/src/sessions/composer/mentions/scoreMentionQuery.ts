const fuzzyScore = (value: string, query: string): number | null => {
  let qi = 0
  let consecutive = 0
  let bonus = 0

  for (let vi = 0; vi < value.length && qi < query.length; vi++) {
    if (value[vi] === query[qi]) {
      consecutive += 1

      const boundary =
        vi === 0 ||
        value[vi - 1] === "-" ||
        value[vi - 1] === "_" ||
        value[vi - 1] === ":" ||
        value[vi - 1] === "/"

      bonus += consecutive * 2 + (boundary ? 6 : 0)
      qi += 1
    } else {
      consecutive = 0
    }
  }

  return qi === query.length ? bonus : null
}

/**
 * Scores a candidate text field against `query`; higher is better, null means
 * no match. Prefers exact, prefix, word-boundary, substring, then fuzzy hits.
 */
export const scoreMentionQuery = (
  rawValue: string,
  rawQuery: string
): number | null => {
  const query = rawQuery.trim().toLowerCase()
  if (query === "") return 0
  const value = rawValue.toLowerCase()
  if (value === query) return 1000
  if (value.startsWith(query)) return 800
  const index = value.indexOf(query)

  if (index >= 0) {
    const boundary = index > 0 && /[-_:/\s]/.test(value[index - 1] ?? "")

    return (boundary ? 600 : 400) - index
  }

  const fuzzy = fuzzyScore(value, query)
  return fuzzy === null ? null : 100 + fuzzy
}
