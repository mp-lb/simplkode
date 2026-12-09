import type { SessionId } from "@mp-lb/simplkode-sessions"
import type { KickoffInput } from "./KickoffInput"

export type JobStepStatus = "pending" | "running" | "done" | "failed"

/** One step of a kick-off, as the user sees it. */
export type JobStep = {
  readonly id: string
  readonly label: string
  /** The shell text it runs, or null when it runs none of the user's. */
  readonly command: string | null
  readonly status: JobStepStatus
  /** What its command has printed so far (the tail, if there's a lot). */
  readonly output: string
  /** Why it failed, or null. */
  readonly error: string | null
}

/**
 * A draft being kicked off: getting its repos ready, then starting its
 * session. The session doesn't exist until every step is done.
 * - `running`: a step is under way;
 * - `failed`: a step failed, and the draft can be edited or tried again;
 * - `started`: the session exists (`session`).
 */
export type SetupJob = {
  readonly input: KickoffInput
  /** When it was kicked off, as epoch ms. */
  readonly startedAt: number
  readonly phase: "running" | "failed" | "started"
  readonly steps: ReadonlyArray<JobStep>
  /** Why it failed when no step is to blame (say, the server went away). */
  readonly error: string | null
  readonly session: SessionId | null
}
