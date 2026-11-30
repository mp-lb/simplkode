import type { SessionLabels } from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"

/** When the next snooze ends after `now`, or null when none will. */
export function nextWake(
  labels: ReadonlyMap<SessionId, SessionLabels>,
  now: number
): number | null {
  let next: number | null = null

  for (const label of labels.values()) {
    const at = label.snoozedUntil ? Date.parse(label.snoozedUntil) : NaN
    if (at > now && (next === null || at < next)) next = at
  }

  return next
}
