import type { FeedState, Transcript } from "@mp-lb/simplcode-sessions"
import { useFeedTimeline } from "../t3like/timeline/useFeedTimeline"
import { DebugLog } from "./DebugLog"

/** One debug record per T3 timeline row of the feed, then the run state. */
export function TimelineRowLogs({
  transcript,
  feed,
}: {
  transcript: Transcript
  feed: FeedState
}) {
  const { rows, runState } = useFeedTimeline(
    transcript.session.id,
    feed,
    transcript.requests
  )

  return (
    <>
      {rows.map((row) => (
        <DebugLog key={row.id} label={`${row.kind} ${row.id}`} value={row} />
      ))}
      <DebugLog label="run state" value={runState} />
    </>
  )
}
