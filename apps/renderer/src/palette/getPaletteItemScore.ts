import { getTextMatchScore } from "./getTextMatchScore"
import type { PaletteItem } from "./PaletteItem"

/** How well an item matches a lowercased query; a title match always beats a keyword match. */
export function getPaletteItemScore(item: PaletteItem, query: string): number {
  const titleScore = getTextMatchScore(item.title, query)
  if (titleScore) return titleScore + 10

  return Math.max(
    0,
    ...item.keywords.map((keyword) => getTextMatchScore(keyword, query))
  )
}
