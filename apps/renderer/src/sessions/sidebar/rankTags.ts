import type { SessionLabels } from "@mp-lb/simplcode-app"
import { isSnoozed } from "./isSnoozed"

/**
 * How many chats in use have each tag: archived ones are left out (their
 * tags too), and snoozed ones keep their tags offered but don't count.
 */
export function countTags(
  labels: Iterable<SessionLabels>,
  now: number
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()

  for (const label of labels) {
    if (label.archived) continue
    const counted = isSnoozed(label, now) ? 0 : 1
    for (const tag of label.tags)
      counts.set(tag, (counts.get(tag) ?? 0) + counted)
  }

  return counts
}

/**
 * The tags the filter offers, most used first: those on chats that aren't
 * archived, by how many chats have them (`countTags`), then alphabetically.
 * The order decides which tags get a number key and which overflow.
 */
export function rankTags(
  counts: ReadonlyMap<string, number>
): ReadonlyArray<string> {
  return [...counts.keys()].sort(
    (a, b) => counts.get(b)! - counts.get(a)! || a.localeCompare(b)
  )
}
