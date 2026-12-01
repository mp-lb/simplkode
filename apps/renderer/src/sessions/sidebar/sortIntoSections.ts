import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { isSnoozed } from "./isSnoozed"
import { needsAttention } from "./needsAttention"
import type { SectionId } from "./SectionId"

type Sections = Record<SectionId, ReadonlyArray<Session>>

/**
 * Sorts sessions into the sidebar's sections: archived first, then snoozed,
 * pinned, needing attention (waiting on the user, or unread), working (the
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
    attention: [],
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

    // A pin is where the user put a chat, so it beats sorting by state:
    // pinned chats stay in Pinned even when they need attention.
    const section: SectionId = label?.archived
      ? "archived"
      : isSnoozed(label, now)
        ? "snoozed"
        : label?.pinnedAt
          ? "pinned"
          : needsAttention(session, label)
            ? "attention"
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

  // Chats blocked on the user first: they're likelier to be stuck.
  sections.attention.sort(
    (a, b) => Number(b.status === "waiting") - Number(a.status === "waiting")
  )

  sections.pinned.sort(by((label) => label?.pinnedAt ?? null))
  sections.snoozed.sort(by((label) => label?.snoozedUntil ?? null))

  return sections
}
