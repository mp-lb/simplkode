import type { Draft } from "@mp-lb/simplkode-app"
import { dueAt } from "./dueAt"

/**
 * Whether a scheduled draft has come due and not been launched since. It
 * stays due however many of its times pass, until it's launched.
 */
export function isDue(
  draft: Pick<Draft, "schedule" | "lastLaunchedAt">,
  now: number
): boolean {
  const at = dueAt(draft)
  return at !== null && at <= now
}
