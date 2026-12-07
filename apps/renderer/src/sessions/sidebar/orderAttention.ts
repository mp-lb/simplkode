import type { Draft, SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { isDue } from "../schedules/isDue"
import type { AttentionItem } from "./AttentionItem"
import { hasWoken } from "./hasWoken"

const sessionPriority = (
  session: Session,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number
): number => {
  if (session.status === "waiting") return 0
  if (hasWoken(labels.get(session.id), now)) return 1
  return 2
}

const draftPriority = (draft: Draft, now: number): number =>
  isDue(draft, now) ? 1 : 3

/**
 * Orders the hidden items in Needs attention by urgency: the currently held
 * triage chat stays on top, followed by sessions waiting for input, woken
 * chats and due scheduled drafts, unread chats, and finally open drafts.
 */
export function orderAttention({
  held,
  sessions,
  drafts,
  labels,
  now,
}: {
  held: Session | undefined
  sessions: ReadonlyArray<Session>
  drafts: ReadonlyArray<Draft>
  labels: ReadonlyMap<SessionId, SessionLabels>
  now: number
}): ReadonlyArray<AttentionItem> {
  const ranked: Array<{ item: AttentionItem; priority: number }> = [
    ...sessions.map((session) => ({
      item: { kind: "session", session } as const,
      priority: sessionPriority(session, labels, now),
    })),
    ...drafts.map((draft) => ({
      item: { kind: "draft", draft } as const,
      priority: draftPriority(draft, now),
    })),
  ]

  ranked.sort((a, b) => a.priority - b.priority)

  const items = ranked.map(({ item }) => item)

  return held ? [{ kind: "session", session: held }, ...items] : items
}
