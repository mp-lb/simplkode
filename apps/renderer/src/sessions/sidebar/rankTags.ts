import type { SessionLabels } from "@mp-lb/simplkode-app"
import { isSnoozed } from "./isSnoozed"

/**
 * How many chats in use have each tag (by `tagsOf`, a chat's own tags by
 * default): archived ones are left out (their tags too), and snoozed ones
 * keep their tags offered but don't count.
 */
export function countTags(
  labels: Iterable<SessionLabels>,
  now: number,
  tagsOf: (label: SessionLabels) => ReadonlyArray<string> = (label) =>
    label.tags
): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()

  for (const label of labels) {
    if (label.archived) continue
    const counted = isSnoozed(label, now) ? 0 : 1
    for (const tag of tagsOf(label))
      counts.set(tag, (counts.get(tag) ?? 0) + counted)
  }

  return counts
}

/**
 * The tags the filter offers: the `pinned` ones first, in their order, even
 * if no chat has them; then those on chats that aren't archived, repos'
 * slugs (`repos`) before other tags, each most used first (`countTags`),
 * then alphabetically. The order decides which tags get a number key and
 * which overflow.
 */
export function rankTags(
  counts: ReadonlyMap<string, number>,
  pinned: ReadonlyArray<string> = [],
  repos: ReadonlySet<string> = new Set()
): ReadonlyArray<string> {
  const ranked = [...counts.keys()]
    .filter((tag) => !pinned.includes(tag))
    .sort(
      (a, b) =>
        Number(repos.has(b)) - Number(repos.has(a)) ||
        counts.get(b)! - counts.get(a)! ||
        a.localeCompare(b)
    )

  return [...pinned, ...ranked]
}
