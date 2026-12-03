import type { Session } from "@mp-lb/simplcode-sessions"

/**
 * When the user last interacted with a session: their last message to it,
 * or when it was made if they've sent none since.
 */
export function lastInteractedAt(
  session: Pick<Session, "lastMessagedAt" | "createdAt">
): string {
  return session.lastMessagedAt ?? session.createdAt
}
