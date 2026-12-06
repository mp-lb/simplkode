import type { PaletteItem } from "./PaletteItem"

/** Items under their headings, keeping their order: headings in order of first appearance. */
export function groupPaletteItems(
  items: ReadonlyArray<PaletteItem>
): ReadonlyArray<{ group: string; items: ReadonlyArray<PaletteItem> }> {
  const groups = new Map<string, PaletteItem[]>()

  for (const item of items) {
    const group = groups.get(item.group)
    if (group) group.push(item)
    else groups.set(item.group, [item])
  }

  return [...groups].map(([group, items]) => ({ group, items }))
}
