import {
  applyFeedEvent,
  type FeedEvent,
  type SessionId,
} from "@mp-lb/simplcode-sessions"
import type { FeedWindow } from "./FeedWindow"

/**
 * Folds a feed event into the window a client holds. A snapshot replaces it,
 * so a window read with more earlier pages swaps in only once it arrives.
 */
export function foldFeedWindow(
  current: FeedWindow | null,
  read: { sessionId: SessionId; earlierPages: number; event: FeedEvent }
): FeedWindow | null {
  const { event, ...window } = read
  if (event.type === "snapshot") return { ...window, feed: event.state }
  if (current === null) return null
  const feed = applyFeedEvent(current.feed, event)
  return feed === null ? null : { ...current, feed }
}
