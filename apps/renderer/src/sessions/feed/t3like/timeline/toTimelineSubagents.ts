import type { FeedState } from "@mp-lb/simplkode-sessions"
import type { TimelineSubagent } from "../components/chat/timelineRowContext"

/**
 * The thread's subagents in their latest state, one per subagent: what T3's
 * rows read from the thread projection's subagents.
 */
export function toTimelineSubagents(
  feed: FeedState
): ReadonlyArray<TimelineSubagent> {
  const byId = new Map<string, TimelineSubagent>()
  for (const { item } of feed.visibleTurnItems)
    if (item.type === "subagent") byId.set(item.subagentId, item)

  return [...byId.values()]
}
