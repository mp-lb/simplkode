import type { SessionLabels } from "@mp-lb/simplcode-app"

/**
 * Whether a chat's snooze has ended and the user hasn't opened it since,
 * so it came back by itself without them seeing it.
 */
export function hasWoken(
  labels: Pick<SessionLabels, "snoozedUntil" | "readAt"> | undefined,
  now: number
): boolean {
  if (!labels?.snoozedUntil) return false
  const woke = Date.parse(labels.snoozedUntil)
  if (woke > now) return false

  return labels.readAt === null || Date.parse(labels.readAt) < woke
}
