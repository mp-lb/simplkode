import type { SessionId, Transcript } from "@mp-lb/simplcode-sessions"
import type { ComposerHandle } from "../composer/ComposerHandle"

/**
 * The contract every session feed implements, so feeds are interchangeable:
 * the transcript to show, the session's composer, and subagent navigation.
 */
export type FeedProps = {
  transcript: Transcript
  /**
   * The session's composer, for rows that change the draft (edit a prompt,
   * quote a reply). Does nothing when the session has no composer.
   */
  composer: ComposerHandle
  /** The subagent session open beside this transcript, if any. */
  openSessionId: SessionId | null
  onOpenSession: (id: SessionId) => void
}
