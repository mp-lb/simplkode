import type { Draft } from "@mp-lb/simplcode-app"
import { nextOccurrence } from "./nextOccurrence"

/**
 * When a scheduled draft comes due: its schedule's next time after it was
 * last launched. Null for a one-off draft.
 */
export function dueAt(
  draft: Pick<Draft, "schedule" | "lastLaunchedAt">
): number | null {
  if (draft.schedule === null || draft.lastLaunchedAt === null) return null

  return nextOccurrence(
    draft.schedule,
    new Date(draft.lastLaunchedAt)
  ).getTime()
}
