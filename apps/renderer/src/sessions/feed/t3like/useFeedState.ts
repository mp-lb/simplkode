import type { FeedState, SessionId } from "@mp-lb/simplcode-sessions"
import { useFeedWindow } from "./useFeedWindow"

/** What the T3-like feed is built from, live; null until its snapshot arrives. */
export function useFeedState(id: SessionId): FeedState | null {
  return useFeedWindow(id, 0)?.feed ?? null
}
