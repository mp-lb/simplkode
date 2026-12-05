import type { FeedState, SessionId } from "@mp-lb/simplcode-sessions"

/** A session's feed state, and how many earlier history pages it was read with. */
export type FeedWindow = {
  readonly sessionId: SessionId
  readonly feed: FeedState
  readonly earlierPages: number
}
