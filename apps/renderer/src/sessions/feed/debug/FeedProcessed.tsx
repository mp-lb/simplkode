import type { FeedProps } from "../FeedProps"
import { toTimelineRows } from "../t3like/rows/toTimelineRows"
import { DebugLog } from "./DebugLog"

/** Debug view: the rows the T3-like feed builds from the transcript. */
export function FeedProcessed({ transcript }: FeedProps) {
  return toTimelineRows(transcript).map((row) => (
    <DebugLog key={row.id} label={`${row.kind} ${row.id}`} value={row} />
  ))
}
