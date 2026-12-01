import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { Session } from "@mp-lb/simplcode-sessions"
import { isUnread } from "./isUnread"

/**
 * Whether a session needs the user: it waits on their answer, or the agent
 * has written since they last read it and has stopped working.
 */
export function needsAttention(
  session: Pick<Session, "status" | "lastReplyAt">,
  labels: Pick<SessionLabels, "readAt"> | undefined
): boolean {
  return (
    session.status === "waiting" ||
    (session.status !== "running" && isUnread(session, labels))
  )
}
