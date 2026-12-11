import type { SessionId, Transcript } from "@mp-lb/simplkode-sessions"
import type { ComposerHandle } from "../composer/ComposerHandle"
import type { EarlierPages } from "./t3like/EarlierPages"
import type { FeedWindow } from "./t3like/FeedWindow"

/**
 * The contract every session feed implements, so feeds are interchangeable:
 * the transcript and feed data to show (loaded before the session view
 * appears), the session's composer, and subagent navigation.
 */
export type FeedProps = {
  transcript: Transcript
  /** What the feed is built from, read with `earlier.pages` older history pages. */
  feedWindow: FeedWindow
  earlier: EarlierPages
  /**
   * The session's composer, for rows that change the draft (edit a prompt,
   * quote a reply). Does nothing when the session has no composer.
   */
  composer: ComposerHandle
  /** The subagent session open beside this transcript, if any. */
  openSessionId: SessionId | null
  onOpenSession: (id: SessionId) => void
}
