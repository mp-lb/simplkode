import { atomWithStorage } from "jotai/utils"

/** Whether transcripts show the scroll debug overlay. */
export const scrollDebugAtom = atomWithStorage(
  "simplcode:scroll-debug",
  false,
  undefined,
  { getOnInit: true }
)
