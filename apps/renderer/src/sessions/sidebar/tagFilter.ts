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

/**
 * A tag's next state when its chip is clicked: a click shows it (or turns it
 * off), a shift-click hides it (or turns that off). A plain click on a
 * hidden tag turns it off.
 */
export function toggleTag(
  filter: TagFilter,
  tag: string,
  hide: boolean
): TagFilter {
  const included = filter.included.filter((other) => other !== tag)
  const excluded = filter.excluded.filter((other) => other !== tag)
  const wasShown = filter.included.includes(tag)
  const wasHidden = filter.excluded.includes(tag)

  if (hide)
    return wasHidden
      ? { ...filter, included, excluded }
      : { ...filter, included, excluded: [...excluded, tag] }

  return wasShown || wasHidden
    ? { ...filter, included, excluded }
    : { ...filter, included: [...included, tag], excluded }
}
