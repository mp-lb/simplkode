import { tagPattern } from "@mp-lb/simplcode-app"

/** A tag the editor offers: one that exists, or the typed one, new. */
export interface TagChoice {
  readonly tag: string
  readonly isNew: boolean
}

/**
 * What the tag editor offers for `typed`: the `ranked` tags not already
 * `picked` that contain it, an exact match first, then those starting with
 * it, each kept in rank order; then the typed tag itself, when it's valid
 * and no tag has that name yet. With nothing typed, every unpicked tag.
 */
export function tagChoices(
  ranked: ReadonlyArray<string>,
  picked: ReadonlyArray<string>,
  typed: string
): ReadonlyArray<TagChoice> {
  const query = typed.trim().toLowerCase()
  const isPicked = new Set(picked.map((tag) => tag.toLowerCase()))

  const fit = (tag: string) => {
    const name = tag.toLowerCase()
    if (name === query) return 0
    return name.startsWith(query) ? 1 : 2
  }

  const existing = ranked
    .filter(
      (tag) =>
        !isPicked.has(tag.toLowerCase()) && tag.toLowerCase().includes(query)
    )
    .map((tag, rank) => ({ tag, rank, fit: fit(tag) }))
    .sort((a, b) => a.fit - b.fit || a.rank - b.rank)
    .map(({ tag }) => ({ tag, isNew: false }))

  const known = [...ranked, ...picked].some(
    (tag) => tag.toLowerCase() === query
  )

  const isNew = query !== "" && !known && tagPattern.test(typed.trim())

  return isNew ? [...existing, { tag: typed.trim(), isNew: true }] : existing
}
