import type { FeedState } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { deriveFeedRunState } from "./deriveFeedRunState"
import type { FeedRunState } from "./FeedRunState"
import { sameFeedRunState } from "./sameFeedRunState"

/**
 * The feed's run state, kept while it says the same: T3 reads it from the
 * thread's structure, which streamed text doesn't change, and the row hooks
 * compare their inputs by identity.
 */
export function useFeedRunState(feed: FeedState): FeedRunState {
  const [state, setState] = useState(() => ({
    feed,
    runState: deriveFeedRunState(feed),
  }))
  if (state.feed === feed) return state.runState

  const next = deriveFeedRunState(feed)
  const runState = sameFeedRunState(state.runState, next)
    ? state.runState
    : next
  setState({ feed, runState })
  return runState
}
