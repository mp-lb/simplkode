import type { ResolvedRepo, SessionLabels } from "@mp-lb/simplcode-app"
import type { Session, SessionId } from "@mp-lb/simplcode-sessions"

/**
 * The shared live snapshots powering the sidebar and toolbar; each field is
 * null until its first snapshot arrives from the server.
 */
export type SessionsData = {
  readonly sessions: ReadonlyArray<Session> | null
  readonly labels: ReadonlyMap<SessionId, SessionLabels> | null
  readonly repos: ReadonlyArray<ResolvedRepo> | null
}
