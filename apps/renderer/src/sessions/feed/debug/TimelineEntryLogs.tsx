import type { FeedState } from "@mp-lb/simplcode-sessions"
import { useTimelineEntries } from "../t3like/useTimelineEntries"
import { DebugLog } from "./DebugLog"

/** One debug record per T3 timeline entry of the feed. */
export function TimelineEntryLogs({
  sessionId,
  feed,
}: {
  sessionId: string
  feed: FeedState
}) {
  return useTimelineEntries(sessionId, feed).map((entry) => (
    <DebugLog
      key={entry.id}
      label={`${entry.kind} ${entry.id}`}
      value={entry}
    />
  ))
}
