import type { FeedProps } from "../FeedProps"
import { TimelineRow } from "./TimelineRow"

/** The first feed: one row per transcript entry. */
export function SessionFeedMVP({
  transcript,
  openSessionId,
  onOpenSession,
}: FeedProps) {
  return transcript.entries.map((entry) => (
    <TimelineRow
      key={entry.id}
      entry={entry}
      openSessionId={openSessionId}
      onOpenSession={onOpenSession}
    />
  ))
}
