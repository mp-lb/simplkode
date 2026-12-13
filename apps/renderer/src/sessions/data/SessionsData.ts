import type { Lock, ResolvedRepo, SessionLabels } from "@mp-lb/simplkode-app"
import type { Session, SessionId } from "@mp-lb/simplkode-sessions"

/**
 * The shared live snapshots powering the sidebar and toolbar; each field is
 * null until its first snapshot arrives from the server.
 */
export type SessionsData = {
  readonly sessions: ReadonlyArray<Session> | null
  readonly labels: ReadonlyMap<SessionId, SessionLabels> | null
  readonly repos: ReadonlyArray<ResolvedRepo> | null
  readonly locks: ReadonlyArray<Lock> | null
}
