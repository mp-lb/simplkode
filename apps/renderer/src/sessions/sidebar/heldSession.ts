import type { Session, SessionId } from "@mp-lb/simplcode-sessions"

/**
 * The chat Needs attention holds on top: the one last opened from it, while
 * it's still the selected chat. A hold on a chat no longer selected is
 * ignored.
 */
export function heldSession(
  hold: SessionId | null,
  selectedId: SessionId | null,
  sessions: ReadonlyArray<Session>
): Session | undefined {
  if (hold === null || hold !== selectedId) return undefined
  return sessions.find((session) => session.id === hold)
}
