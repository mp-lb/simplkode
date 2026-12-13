import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"
import { isSnoozed } from "./isSnoozed"
import { lastInteractedAt } from "./lastInteractedAt"
import type { SectionId } from "./SectionId"

type Sections = Record<SectionId, ReadonlyArray<Session>>

/**
 * Sorts sessions into the sidebar's sections: archived first (cleaning up
 * while a job removing their worktrees runs or is stuck), then snoozed,
 * pinned, quick chats (whether answering or not: their state hardly
 * matters), working (the agent is running a turn), waiting (on background work it
 * started, such as a timer, or in line for a lock: woken either way), and
 * the rest are idle,
 * including those that need the user. Pinned sessions are in the order the user put
 * them in, snoozed ones wake soonest first, archived ones are most recently
 * archived first, and the rest are by when the user last interacted with
 * them, latest first, so replies and reading don't reshuffle them; in idle,
 * sessions waiting on the user come first. Unread ones stay in place: reading
 * one mustn't move it from under j and k.
 */
export function sortIntoSections(
  sessions: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number,
  /** Sessions with a worktree cleanup job. */
  cleaningUp: ReadonlySet<SessionId>,
  /** Whether a session is a quick chat rather than an agent. */
  isQuickChat: (session: Session) => boolean = () => false,
  /** Sessions in line for a lock. */
  inLockQueue: ReadonlySet<SessionId> = new Set()
): Sections {
  const sections: Record<SectionId, Session[]> = {
    // What the tag filter hides; the sidebar works it out itself.
    attention: [],
    pinned: [],
    // Drafts aren't sessions; the sidebar lists them itself.
    drafts: [],
    idle: [],
    working: [],
    waiting: [],
    quickChats: [],
    snoozed: [],
    // Scheduled drafts aren't sessions either.
    scheduled: [],
    cleanup: [],
    archived: [],
  }

  for (const session of sessions) {
    const label = labels.get(session.id)

    // A pin is where the user put a chat, so it beats sorting by state.
    const section: SectionId = label?.archived
      ? cleaningUp.has(session.id)
        ? "cleanup"
        : "archived"
      : isSnoozed(label, now)
        ? "snoozed"
        : label?.pinnedAt
          ? "pinned"
          : isQuickChat(session)
            ? "quickChats"
            : session.status === "running"
              ? "working"
              : session.status === "background" || inLockQueue.has(session.id)
                ? "waiting"
                : "idle"

    sections[section].push(session)
  }

  // Latest interacted with first; an agent's reply doesn't move a chat.
  const newest = (a: Session, b: Session) =>
    lastInteractedAt(b).localeCompare(lastInteractedAt(a))

  // Most recently archived first; older archived chats without a date fall
  // back to when the user last interacted with them.
  const archivedAt = (session: Session) =>
    labels.get(session.id)?.archivedAt ?? ""

  const archivedNewest = (a: Session, b: Session) =>
    archivedAt(b).localeCompare(archivedAt(a)) || newest(a, b)

  // Chats waiting on the user come first; only answering moves them.
  const waiting = (session: Session) => (session.status === "waiting" ? 0 : 1)

  sections.idle.sort((a, b) => waiting(a) - waiting(b) || newest(a, b))
  sections.working.sort(newest)
  sections.waiting.sort(newest)
  sections.quickChats.sort(newest)
  sections.archived.sort(archivedNewest)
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
