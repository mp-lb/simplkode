import { defaultFilter } from "cmdk"

/**
 * The items fuzzily matching `query`, best match first, using the same
 * matcher as the app's command menus. `text` gives an item's main text and
 * `keywords` other text it may be found by. An empty query keeps every item
 * in its order.
 */
export function fuzzyFilter<T>(
  items: ReadonlyArray<T>,
  query: string,
  text: (item: T) => string,
  keywords: (item: T) => string[] = () => []
): ReadonlyArray<T> {
  const search = query.trim()
  if (search === "") return items

  return items
    .map((item, index) => ({
      item,
      index,
      score: defaultFilter(text(item), search, keywords(item)),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item)
}
