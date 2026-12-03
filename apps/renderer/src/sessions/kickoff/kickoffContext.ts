import { createContext } from "react"
import type { KickoffInput } from "./KickoffInput"
import type { SetupJob } from "./SetupJob"

/** The drafts being kicked off, by draft id, and how to drive them. */
export type Kickoffs = {
  readonly jobs: ReadonlyMap<string, SetupJob>
  readonly kickOff: (draftId: string, input: KickoffInput) => void
  /** Stops a running kick-off (cleaning up what it made) and goes back to editing. */
  readonly cancel: (draftId: string) => void
  /** Forgets a kick-off that failed or started, as on going back to editing. */
  readonly dismiss: (draftId: string) => void
  /**
   * Marks a draft as on screen until the returned function runs. A kick-off
   * that starts its session while nobody's watching is forgotten at once;
   * one being watched waits for its screen to open the session.
   */
  readonly watch: (draftId: string) => () => void
}

export const KickoffContext = createContext<Kickoffs | null>(null)
