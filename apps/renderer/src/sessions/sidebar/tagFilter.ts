/**
 * Which chats the sidebar shows by their tags: with `all` of the picked
 * tags, `any` of them, or `not` (none of them). No picked tags shows all.
 */
export type TagFilter = {
  readonly mode: "all" | "any" | "not"
  readonly tags: ReadonlyArray<string>
}

/** Whether a chat with `tags` passes the filter. */
export function matchesTagFilter(
  tags: ReadonlyArray<string>,
  filter: TagFilter
): boolean {
  if (filter.tags.length === 0) return true

  switch (filter.mode) {
    case "all":
      return filter.tags.every((tag) => tags.includes(tag))
    case "any":
      return filter.tags.some((tag) => tags.includes(tag))
    case "not":
      return !filter.tags.some((tag) => tags.includes(tag))
  }
}
