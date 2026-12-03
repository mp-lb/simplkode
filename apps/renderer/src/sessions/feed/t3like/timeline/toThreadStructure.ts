import type { FeedState } from "@mp-lb/simplcode-sessions"
import type { ThreadStructure } from "../client-runtime/state/models"

/**
 * The thread structure T3's run summaries read, from the feed state. The feed
 * carries only the visible turn items, so they stand in for all of them.
 */
export function toThreadStructure(feed: FeedState): ThreadStructure {
  return {
    thread: feed.thread,
    runs: feed.runs,
    nodes: feed.nodes,
    providerSessions: feed.providerSessions,
    providerThreads: feed.providerThreads,
    providerTurns: feed.providerTurns,
    turnItems: feed.visibleTurnItems.map((row) => row.item),
  }
}
