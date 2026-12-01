import type { SessionLabels } from "@mp-lb/simplcode-app"

/** How many chats that aren't archived have each tag. */
export function countTags(
  labels: Iterable<SessionLabels>
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()

  for (const label of labels) {
    if (label.archived) continue
    for (const tag of label.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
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
