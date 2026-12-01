import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { isSnoozed } from "./isSnoozed"
import { isUnread } from "./isUnread"
import type { SectionId } from "./SectionId"

type Sections = Record<SectionId, ReadonlyArray<Session>>

/**
 * Sorts sessions into the sidebar's sections: archived first, then snoozed,
 * pinned, working (the agent is running), and the rest are idle, including
 * those that need the user. Pinned sessions are in the order the user put
 * them in, snoozed ones wake soonest first, and the rest are newest first by
 * when they were made, so replies don't reshuffle them; in idle, sessions
 * waiting on the user come first, then unread ones.
 */
export function sortIntoSections(
  sessions: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number
): Sections {
  const sections: Record<SectionId, Session[]> = {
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

    // A pin is where the user put a chat, so it beats sorting by state.
    const section: SectionId = label?.archived
      ? "archived"
      : isSnoozed(label, now)
        ? "snoozed"
        : label?.pinnedAt
          ? "pinned"
          : session.status === "running"
            ? "working"
            : "idle"

    sections[section].push(session)
  }

  // Newest first by when they were made, so a reply doesn't move a chat.
  const newest = (a: Session, b: Session) =>
    (b.createdAt ?? "").localeCompare(a.createdAt ?? "")

  // What needs the user comes first: waiting on them, then unread.
  const urgency = (session: Session) =>
    session.status === "waiting"
      ? 0
      : isUnread(session, labels.get(session.id))
        ? 1
        : 2

  sections.idle.sort((a, b) => urgency(a) - urgency(b) || newest(a, b))
  sections.working.sort(newest)
  sections.archived.sort(newest)
  // The pinned are in the order the user put them in.
  sections.pinned.sort(
    (a, b) =>
      (labels.get(a.id)?.pinPosition ?? 0) -
      (labels.get(b.id)?.pinPosition ?? 0)
  )

  sections.snoozed.sort(
    (a, b) =>
      Date.parse(labels.get(a.id)?.snoozedUntil ?? "") -
      Date.parse(labels.get(b.id)?.snoozedUntil ?? "")
  )

  return sections
}
