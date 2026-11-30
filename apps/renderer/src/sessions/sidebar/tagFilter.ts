/**
 * Which chats the sidebar shows by their tags. Each tag is included,
 * excluded or neither: a chat shows when it has no excluded tag and, if any
 * tags are included, `all` or `any` of them (`match`).
 */
export type TagFilter = {
  readonly included: ReadonlyArray<string>
  readonly excluded: ReadonlyArray<string>
  readonly match: "all" | "any"
}

export const noTagFilter: TagFilter = {
  included: [],
  excluded: [],
  match: "any",
}

/** Whether the filter hides anything. */
export const isFiltering = (filter: TagFilter) =>
  filter.included.length > 0 || filter.excluded.length > 0

/** Whether a chat with `tags` passes the filter. */
export function matchesTagFilter(
  tags: ReadonlyArray<string>,
  filter: TagFilter
): boolean {
  if (filter.excluded.some((tag) => tags.includes(tag))) return false
  if (filter.included.length === 0) return true

  return filter.match === "all"
    ? filter.included.every((tag) => tags.includes(tag))
    : filter.included.some((tag) => tags.includes(tag))
}

/** A tag's next state when its chip is clicked: off, then included, then excluded. */
export function cycleTag(filter: TagFilter, tag: string): TagFilter {
  const without = {
    included: filter.included.filter((other) => other !== tag),
    excluded: filter.excluded.filter((other) => other !== tag),
  }

  if (filter.included.includes(tag))
    return { ...filter, ...without, excluded: [...without.excluded, tag] }
  if (filter.excluded.includes(tag)) return { ...filter, ...without }

  return { ...filter, ...without, included: [...without.included, tag] }
}
