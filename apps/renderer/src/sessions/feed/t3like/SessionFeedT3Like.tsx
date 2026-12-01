import type { FeedProps } from "../FeedProps"
import { TimelineRow as EntryRow } from "../mvp/TimelineRow"
import { WorkingTimelineRow } from "./components/chat/TimelineWorkGroupRows"
import { toTimelineRows } from "./rows/toTimelineRows"

/**
 * The feed ported from T3 Code. Rows not ported yet fall back to the MVP
 * feed's rendering of their entry.
 */
export function SessionFeedT3Like({
  transcript,
  openSessionId,
  onOpenSession,
}: FeedProps) {
  return toTimelineRows(transcript).map((row) => {
    switch (row.kind) {
      case "entry":
        return (
          <EntryRow
            key={row.id}
            entry={row.entry}
            openSessionId={openSessionId}
            onOpenSession={onOpenSession}
          />
        )
      case "working":
        return <WorkingTimelineRow key={row.id} row={row} />
    }
  })
}
