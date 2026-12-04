import type { Draft, DraftContent } from "@mp-lb/simplcode-app"
import { createContext } from "react"

/** The app's drafts by id (null until they've loaded), and how to change them. */
export type Drafts = {
  readonly byId: ReadonlyMap<string, Draft> | null
  readonly save: (id: string, content: DraftContent) => void
  readonly remove: (id: string) => void
  /** Records that a scheduled draft was launched, so it waits for its next time. */
  readonly launched: (id: string) => void
}

export const DraftsContext = createContext<Drafts>({
  byId: null,
  save: () => {},
  remove: () => {},
  launched: () => {},
})
