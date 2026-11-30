import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { isSnoozed } from "./isSnoozed"
import type { SectionId } from "./SectionId"

type Sections = Record<SectionId, ReadonlyArray<Session>>

/**
 * Sorts sessions into the sidebar's sections, as T3 Code does: archived
 * first, then snoozed, then working (the agent is running), and the rest
 * are active. `sessions` arrive most recently active first, and keep that
 * order, except snoozed sessions, which wake soonest first.
 */
export function sortIntoSections(
  sessions: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number
): Sections {
  const sections: Record<SectionId, Session[]> = {
    active: [],
    working: [],
    snoozed: [],
    archived: [],
  }

  for (const session of sessions) {
    const label = labels.get(session.id)

    const section: SectionId = label?.archived
      ? "archived"
      : isSnoozed(label, now)
        ? "snoozed"
        : session.status === "running"
          ? "working"
          : "active"

    sections[section].push(session)
  }

  sections.snoozed.sort(
    (a, b) =>
      Date.parse(labels.get(a.id)?.snoozedUntil ?? "") -
      Date.parse(labels.get(b.id)?.snoozedUntil ?? "")
  )

  return sections
}
