import type { Entry, Transcript } from "@mp-lb/simplcode-sessions"
import type { FeedState } from "@mp-lb/simplcode-sessions"
import { useMemo } from "react"
import type { FeedProps } from "../FeedProps"
import { WorkingTimelineRow } from "./components/chat/TimelineWorkGroupRows"
import { FallbackTimelineRow } from "./FallbackTimelineRow"
import { useFeedTimeline } from "./timeline/useFeedTimeline"
import { useFeedState } from "./useFeedState"

/**
 * The feed ported from T3 Code: T3's timeline rows, built from the feed
 * state. Rows whose components aren't ported yet use `FallbackTimelineRow`.
 */
export function SessionFeedT3Like(props: FeedProps) {
  const feed = useFeedState(props.transcript.session.id)
  if (feed === null) return null
  return <FeedRows {...props} feed={feed} />
}

function FeedRows({
  transcript,
  feed,
  openSessionId,
  onOpenSession,
}: FeedProps & { feed: FeedState }) {
  const timeline = useFeedTimeline(
    transcript.session.id,
    feed,
    transcript.requests
  )
  const entryById = useEntryById(transcript)

  return timeline.rows.map((row) =>
    row.kind === "working" ? (
      <WorkingTimelineRow key={row.id} row={row} />
    ) : (
      <FallbackTimelineRow
        key={row.id}
        row={row}
        entryById={entryById}
        timeline={timeline}
        openSessionId={openSessionId}
        onOpenSession={onOpenSession}
      />
    )
  )
}

function useEntryById(transcript: Transcript): ReadonlyMap<string, Entry> {
  return useMemo(
    () => new Map(transcript.entries.map((entry) => [entry.id, entry])),
    [transcript.entries]
  )
}
