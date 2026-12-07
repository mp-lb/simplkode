import type { Session } from "@mp-lb/simplcode-sessions"

/**
 * Whether a session's agent is working: running a turn, or waiting on
 * background work it started, which it carries on from by itself.
 */
export const isWorking = (session: Pick<Session, "status">): boolean =>
  session.status === "running" || session.status === "background"
