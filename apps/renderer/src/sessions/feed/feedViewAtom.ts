import { atomWithStorage } from "jotai/utils"
import { type FeedView, feedViews } from "./feedViews"

/** Whether a stored value still names a feed. */
const isFeedView = (value: unknown): value is FeedView =>
  typeof value === "string" && value in feedViews

/**
 * Which feed sessions show: the T3-like feed, or a debug view. A stored
 * choice that no longer exists (the removed MVP feed) falls back to it.
 */
export const feedViewAtom = atomWithStorage<FeedView>(
  "simplkode:feed-view",
  "t3like",
  {
    getItem: (key, initialValue) => {
      try {
        const stored: unknown = JSON.parse(localStorage.getItem(key) ?? "null")
        return isFeedView(stored) ? stored : initialValue
      } catch {
        return initialValue
      }
    },
    setItem: (key, value) => localStorage.setItem(key, JSON.stringify(value)),
    removeItem: (key) => localStorage.removeItem(key),
  },
  { getOnInit: true }
)
