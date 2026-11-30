import { atomWithStorage } from "jotai/utils"
import { noTagFilter, type TagFilter } from "./tagFilter"

/**
 * The sidebar's tag filter and whether its panel is open, remembered on this
 * machine. The toolbar's filter button and the sidebar share it.
 */
export const tagFilterAtom = atomWithStorage<
  TagFilter & { readonly open: boolean }
>("simplcode:tag-filter", { ...noTagFilter, open: false }, undefined, {
  getOnInit: true,
})
