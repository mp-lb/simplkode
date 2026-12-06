import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { MessageSquare } from "lucide-react"
import { chatFilterTags } from "../sessions/sidebar/chatFilterTags"
import { isSnoozed } from "../sessions/sidebar/isSnoozed"
import type { PaletteItem } from "./PaletteItem"

/**
 * Every chat that isn't archived (snoozed ones included, and marked) as a
 * palette item, found by title, then its tags, repos and notes. Picking one
 * shows it in the sidebar (`reveal`) and opens it.
 */
export function chatPaletteItems({
  sessions,
  labels,
  reposById,
  now,
  open,
  reveal,
}: {
  sessions: ReadonlyArray<Session>
  labels: ReadonlyMap<SessionId, SessionLabels>
  reposById: ReadonlyMap<RepoId, Repo>
  now: number
  open: (id: SessionId) => void
  reveal: (tags: ReadonlyArray<string>) => void
}): ReadonlyArray<PaletteItem> {
  return sessions.flatMap((session) => {
    const label = labels.get(session.id)
    if (label?.archived) return []
    const tags = chatFilterTags(label, reposById)

    return [
      {
        id: `chat:${session.id}`,
        title: session.title,
        keywords: [...tags, label?.notes ?? ""],
        Icon: MessageSquare,
        source: "chat",
        group: "Chats",
        subtitle: isSnoozed(label, now) ? "Snoozed" : null,
        binding: null,
        run: () => {
          reveal(tags)
          open(session.id)
        },
      },
    ]
  })
}
