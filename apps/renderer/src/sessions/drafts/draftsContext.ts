import type { Draft, DraftContent } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { createContext } from "react"

/** The app's drafts by id (null until they've loaded), and how to change them. */
export type Drafts = {
  readonly byId: ReadonlyMap<string, Draft> | null
  readonly save: (id: string, content: DraftContent) => void
  readonly remove: (id: string) => void
  /** New-chat drafts deleted while the window has been open. */
  readonly deleted: ReadonlySet<string>
  /**
   * Records that a draft started its chat, which takes over its worktrees:
   * a one-off is used up, and a scheduled one waits for its next time.
   */
  readonly launched: (id: string, sessionId: SessionId) => void
}

export const DraftsContext = createContext<Drafts>({
  byId: null,
  save: () => {},
  remove: () => {},
  deleted: new Set(),
  launched: () => {},
})
