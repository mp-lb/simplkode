import type { SessionId } from "@mp-lb/simplkode-sessions"
import type { ReactNode } from "react"

export type SessionViewProps = {
  id: SessionId
  /** The subagent session open beside this one, if any. */
  openSessionId?: SessionId | null
  onOpenSession: (id: SessionId) => void
  /** Controls before and after the title, such as back and close. */
  headerStart?: ReactNode
  headerEnd?: ReactNode
  /** Off for a subagent beside its parent, so the stop shortcut stops the parent. */
  stopShortcut?: boolean
}
