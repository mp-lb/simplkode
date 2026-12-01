import type { SessionId, Transcript } from "@mp-lb/simplcode-sessions"

/** What every session feed gets: the transcript, and subagent navigation. */
export type FeedProps = {
  transcript: Transcript
  /** The subagent session open beside this transcript, if any. */
  openSessionId: SessionId | null
  onOpenSession: (id: SessionId) => void
}
