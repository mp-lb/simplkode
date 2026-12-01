import { atomWithStorage } from "jotai/utils"
import { noTagFilter, type TagFilter } from "./tagFilter"

/** The sidebar's tag filter, remembered on this machine. */
export const tagFilterAtom = atomWithStorage<TagFilter>(
  "simplcode:tag-filter",
  noTagFilter,
  undefined,
  { getOnInit: true }
)
