import type { Transcript } from "@mp-lb/simplcode-sessions"
import type { TimelineRow } from "./TimelineRow"

/**
 * The T3-like feed's rows from a transcript: Simplcode's stand-in for T3
 * Code's `useTimelineRows`. While the session works, a working row follows
 * the entries, timed from the latest prompt (T3 times it from the turn's start,
 * which the transcript doesn't carry yet).
 */
export function toTimelineRows(transcript: Transcript): TimelineRow[] {
  const rows: TimelineRow[] = transcript.entries.map((entry) => ({
    kind: "entry",
    id: entry.id,
    entry,
  }))
  if (transcript.session.status === "running")
    rows.push({
      kind: "working",
      id: "working-indicator-row",
      createdAt:
        transcript.entries.findLast((entry) => entry.type === "user")?.at ??
        null,
    })
  return rows
}
