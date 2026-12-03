import type { Entry, SessionId } from "@mp-lb/simplcode-sessions"
import { TimelineRow as EntryRow } from "../mvp/TimelineRow"
import {
  liveWorkEntryLabel,
  workEntryDisplayLabel,
  type MessagesTimelineRow,
} from "./components/chat/MessagesTimeline.logic"
import type { WorkLogEntry } from "./session-logic"
import type { FeedTimeline } from "./timeline/FeedTimeline"

type FallbackTimelineRowProps = {
  row: MessagesTimelineRow
  /** The transcript's entries by id: a turn item's entry has the item's id. */
  entryById: ReadonlyMap<string, Entry>
  timeline: FeedTimeline
  openSessionId: SessionId | null
  onOpenSession: (id: SessionId) => void
}

/**
 * Stands in for T3's row components until they are ported: a row's turn
 * items render as the MVP feed renders their transcript entries, and the
 * rows T3 adds (folds, tool group summaries, live activity) as one line.
 */
export function FallbackTimelineRow({
  row,
  entryById,
  timeline,
  openSessionId,
  onOpenSession,
}: FallbackTimelineRowProps) {
  const { disclosures, runState } = timeline
  const entries = (ids: ReadonlyArray<string>) =>
    ids.flatMap((id) => {
      const entry = entryById.get(id)
      return entry
        ? [
            <EntryRow
              key={id}
              entry={entry}
              openSessionId={openSessionId}
              onOpenSession={onOpenSession}
            />,
          ]
        : []
    })
  const workEntries = (group: ReadonlyArray<WorkLogEntry>) =>
    group.map((entry) => {
      const id = entry.projectedItem?.item.id
      const shown = id === undefined ? [] : entries([id])
      return shown.length > 0 ? (
        shown
      ) : (
        <Line key={entry.id} text={workEntryDisplayLabel(entry, undefined)} />
      )
    })

  switch (row.kind) {
    case "message":
      return entries([row.projectedItem?.item.id ?? row.id])
    case "event":
      return entries(
        (row.subagents ?? [row.projectedItem]).map(({ item }) => item.id)
      )
    case "work":
      return row.displayLabel === undefined ? (
        workEntries(row.groupedEntries)
      ) : (
        <Line text={row.displayLabel} />
      )
    case "work-live":
      return (
        <Line text={liveWorkEntryLabel(row.entry, undefined, row.active)} />
      )
    case "work-toggle":
      return (
        <Toggle
          text={row.summary}
          expanded={row.expanded}
          onToggle={() => disclosures.onToggleWorkGroup(row.groupId)}
        />
      )
    case "turn-fold":
      return (
        <Toggle
          text={row.label}
          expanded={row.expanded}
          onToggle={() => disclosures.onToggleTurnFold(row.runId)}
        />
      )
    case "attempt-fold":
      return (
        <Toggle
          text={row.label}
          expanded={row.expanded}
          onToggle={() => disclosures.onToggleAttemptFold(row.attemptId)}
        />
      )
    case "thinking":
      return (
        <Line
          text={runState.providerStartingLabel ?? row.label ?? "Thinking"}
        />
      )
    case "context-compaction":
      return <Line text={row.title ?? row.label} />
    case "viewed-images":
    case "assistant-meta":
    case "working":
      return null
  }
}

function Line({ text }: { text: string }) {
  return <p className="truncate text-xs text-muted-foreground">{text}</p>
}

function Toggle({
  text,
  expanded,
  onToggle,
}: {
  text: string
  expanded: boolean
  onToggle: () => void
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      onClick={onToggle}
      className="truncate text-left text-xs text-muted-foreground hover:text-foreground"
    >
      {text}
    </button>
  )
}
