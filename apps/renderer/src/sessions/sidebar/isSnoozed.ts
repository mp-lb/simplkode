import type { SessionLabels } from "@mp-lb/simplkode-app"

/** Whether a snooze is still on at `now`. A passed snooze counts as none. */
export function isSnoozed(
  labels: SessionLabels | undefined,
  now: number
): boolean {
  return labels?.snoozedUntil != null && Date.parse(labels.snoozedUntil) > now
}
