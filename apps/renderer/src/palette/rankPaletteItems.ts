import { getPaletteItemScore } from "./getPaletteItemScore"
import type { PaletteItem } from "./PaletteItem"

/**
 * The items matching a search, best match first whatever their kind (ties
 * keep the order given). Before a search, just the commands.
 */
export function rankPaletteItems(
  items: ReadonlyArray<PaletteItem>,
  search: string
): ReadonlyArray<PaletteItem> {
  const query = search.trim().toLowerCase().replace(/\s+/g, " ")
  if (!query) return items.filter((item) => item.source === "command")

  return items
    .map((item, index) => ({
      item,
      index,
      score: getPaletteItemScore(item, query),
    }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ item }) => item)
}
