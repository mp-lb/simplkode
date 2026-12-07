import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session } from "@mp-lb/simplkode-sessions"
import { isWorking } from "../isWorking"
import { isUnread } from "./isUnread"

/**
 * Whether a session needs the user: it waits on their answer, or the agent
 * has written since they last read it and has stopped working (waiting on
 * background work it started is still working).
 */
export function needsAttention(
  session: Pick<Session, "status" | "lastReplyAt">,
  labels: Pick<SessionLabels, "readAt"> | undefined
): boolean {
  return (
    session.status === "waiting" ||
    (!isWorking(session) && isUnread(session, labels))
  )
}
