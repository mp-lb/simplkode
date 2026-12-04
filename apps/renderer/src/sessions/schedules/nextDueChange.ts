import type { Draft } from "@mp-lb/simplcode-app"
import { dueAt } from "./dueAt"

/** When the next scheduled draft comes due after `now`, or null when none will. */
export function nextDueChange(
  drafts: Iterable<Draft>,
  now: number
): number | null {
  let next: number | null = null

  for (const draft of drafts) {
    const at = dueAt(draft)
    if (at !== null && at > now && (next === null || at < next)) next = at
  }

  return next
}
