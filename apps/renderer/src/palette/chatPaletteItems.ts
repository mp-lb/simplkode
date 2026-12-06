import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"
import { MessageSquare } from "lucide-react"
import type { PaletteItem } from "./PaletteItem"

/** Every chat as a palette item that opens it, found by title, tags and notes. */
export function chatPaletteItems(
  sessions: ReadonlyArray<Session>,
  labels: ReadonlyMap<SessionId, SessionLabels>,
  open: (id: SessionId) => void
): ReadonlyArray<PaletteItem> {
  return sessions.map((session) => {
    const label = labels.get(session.id)

    return {
      id: `chat:${session.id}`,
      title: session.title,
      keywords: [...(label?.tags ?? []), label?.notes ?? ""],
      Icon: MessageSquare,
      source: "chat",
      group: "Go to chat",
      subtitle: label?.archived ? "Archived" : null,
      binding: null,
      run: () => open(session.id),
    }
  })
}
