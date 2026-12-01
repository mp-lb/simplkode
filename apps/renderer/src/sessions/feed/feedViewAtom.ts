import { atomWithStorage } from "jotai/utils"
import type { FeedView } from "./feedViews"

/** Which feed sessions show. A switch while the T3-like feed is ported. */
export const feedViewAtom = atomWithStorage<FeedView>(
  "simplcode:feed-view",
  "mvp",
  undefined,
  { getOnInit: true }
)
