import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { isSnoozed } from "./isSnoozed"
import type { SectionId } from "./SectionId"

type Sections = Record<SectionId, ReadonlyArray<Session>>

/**
 * Sorts sessions into the sidebar's sections, as T3 Code does: archived
 * first, then snoozed, waiting (for the user's input), pinned, working (the
 * agent is running), and the rest are idle. `sessions` arrive most recently active first, and keep that
 * order, except pinned sessions, which keep the order they were pinned in,
 * and snoozed ones, which wake soonest first.
 */
export function sortIntoSections(
  sessions: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number
): Sections {
  const sections: Record<SectionId, Session[]> = {
    waiting: [],
    pinned: [],
    // Drafts aren't sessions; the sidebar lists them itself.
    drafts: [],
    idle: [],
    working: [],
    snoozed: [],
    archived: [],
  }

  for (const session of sessions) {
    const label = labels.get(session.id)

    // Waiting comes before pinned: a chat that needs the user shows there.
    const section: SectionId = label?.archived
      ? "archived"
      : isSnoozed(label, now)
        ? "snoozed"
        : session.status === "waiting"
          ? "waiting"
          : label?.pinnedAt
            ? "pinned"
            : session.status === "running"
              ? "working"
              : "idle"

    sections[section].push(session)
  }

  const by =
    (time: (labels: SessionLabels | undefined) => string | null) =>
    (a: Session, b: Session) =>
      Date.parse(time(labels.get(a.id)) ?? "") -
      Date.parse(time(labels.get(b.id)) ?? "")

  sections.pinned.sort(by((label) => label?.pinnedAt ?? null))
  sections.snoozed.sort(by((label) => label?.snoozedUntil ?? null))

  return sections
}
