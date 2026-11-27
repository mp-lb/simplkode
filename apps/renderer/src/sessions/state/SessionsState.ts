import type { Session, SessionSummary } from "@mp-lb/simplcode-session"

export type SessionsState = {
  summaries: SessionSummary[]
  /** Full sessions, fetched when opened and kept current from changes. */
  details: Record<string, Session>
}

export const initialSessionsState: SessionsState = {
  summaries: [],
  details: {},
}
