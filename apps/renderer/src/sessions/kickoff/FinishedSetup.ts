import type { SessionId } from "@mp-lb/simplkode-sessions"

/** A kick-off that got its repos ready and started its session. */
export type FinishedSetup = {
  readonly draftId: string
  /** The chat's title. */
  readonly label: string
  readonly session: SessionId
  /** When it was kicked off and when its session started, as epoch ms. */
  readonly startedAt: number
  readonly finishedAt: number
}
