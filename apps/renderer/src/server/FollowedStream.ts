import type { CallOutcome } from "./CallOutcome"

/** A stream being followed: stop it, or wait for it to end. */
export type FollowedStream = {
  /** Stops the stream, on the server too. */
  readonly cancel: () => void
  readonly done: Promise<CallOutcome<void>>
}
