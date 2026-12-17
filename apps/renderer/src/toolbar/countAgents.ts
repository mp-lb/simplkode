import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { sessionActivity } from "../sessions/sidebar/sessionActivity"
import { isSnoozed } from "../sessions/sidebar/isSnoozed"

export type AgentCounts = {
  working: number
  workingSubagents: number
  waiting: number
  idle: number
  snoozed: number
}

/**
 * How many agents are working, waiting, idle and snoozed at `now`, the way the sidebar
 * sorts them, except pinned ones count by their state. Archived ones are left
 * out.
 */
export function countAgents(
  sessions: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number,
  inLockQueue: ReadonlySet<SessionId>
): AgentCounts {
  const counts: AgentCounts = {
    working: 0,
    workingSubagents: 0,
    waiting: 0,
    idle: 0,
    snoozed: 0,
  }

  for (const session of sessions) {
    const label = labels.get(session.id)
    if (label?.archived) continue

    if (isSnoozed(label, now)) {
      counts.snoozed++
      continue
    }

    counts[sessionActivity(session.status, inLockQueue.has(session.id))]++
    counts.workingSubagents += session.workingSubagents ?? 0
  }

  counts.working += counts.workingSubagents
  return counts
}
