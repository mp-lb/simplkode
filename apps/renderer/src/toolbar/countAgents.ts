import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { isWorking } from "../sessions/isWorking"
import { isSnoozed } from "../sessions/sidebar/isSnoozed"

export type AgentCounts = { working: number; idle: number; snoozed: number }

/**
 * How many agents are working, idle and snoozed at `now`, the way the sidebar
 * sorts them, except pinned ones count by their state. Archived ones are left
 * out.
 */
export function countAgents(
  sessions: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number
): AgentCounts {
  const counts: AgentCounts = { working: 0, idle: 0, snoozed: 0 }

  for (const session of sessions) {
    const label = labels.get(session.id)
    if (label?.archived) continue

    if (isSnoozed(label, now)) counts.snoozed++
    else if (isWorking(session)) counts.working++
    else counts.idle++
  }

  return counts
}
