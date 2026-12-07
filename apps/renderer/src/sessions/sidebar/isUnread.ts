import type { SessionLabels } from "@mp-lb/simplkode-app"
import type { Session } from "@mp-lb/simplkode-sessions"

/** Whether the agent has written since the user last read the session. */
export function isUnread(
  session: Pick<Session, "lastReplyAt">,
  labels: Pick<SessionLabels, "readAt"> | undefined
): boolean {
  if (session.lastReplyAt === null) return false
  if (!labels?.readAt) return true

  return Date.parse(session.lastReplyAt) > Date.parse(labels.readAt)
}
