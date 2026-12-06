import { getPaletteItemScore } from "./getPaletteItemScore"
import type { PaletteItem } from "./PaletteItem"

const sourceRank = { command: 0, chat: 1, draft: 1 } as const

/**
 * The items matching a search, commands first, then best match (chats and
 * drafts together), then in the order given. Before a search, just the commands.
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
    .sort(
      (a, b) =>
        sourceRank[a.item.source] - sourceRank[b.item.source] ||
        b.score - a.score ||
        a.index - b.index
    )
    .map(({ item }) => item)
}
