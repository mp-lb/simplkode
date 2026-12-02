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
 * A tag's next state when its chip is clicked, like tabs:
 * - `only`: show just this tag; on the only tag picked, clear the filter;
 * - `add`: add this tag to those shown, or take it out;
 * - `hide`: hide chats with this tag, or stop hiding them.
 * Adding or hiding keeps the other picks.
 */
export function clickTag(
  filter: TagFilter,
  tag: string,
  action: "only" | "add" | "hide"
): TagFilter {
  const included = filter.included.filter((other) => other !== tag)
  const excluded = filter.excluded.filter((other) => other !== tag)

  switch (action) {
    case "only": {
      const alone =
        filter.included.length === 1 &&
        filter.included[0] === tag &&
        filter.excluded.length === 0

      return alone
        ? { ...filter, included: [], excluded: [] }
        : { ...filter, included: [tag], excluded: [] }
    }

    case "add":
      return filter.included.includes(tag)
        ? { ...filter, included, excluded }
        : { ...filter, included: [...included, tag], excluded }
    case "hide":
      return filter.excluded.includes(tag)
        ? { ...filter, included, excluded }
        : { ...filter, included, excluded: [...excluded, tag] }
  }
}

/**
 * Filters by `tag` from elsewhere (such as a session's tag chips): with no
 * filter on, shows just that tag; with one on, adds it to those shown.
 */
export function filterByTag(filter: TagFilter, tag: string): TagFilter {
  if (!isFiltering(filter)) return clickTag(filter, tag, "only")

  return filter.included.includes(tag) ? filter : clickTag(filter, tag, "add")
}

/**
 * The next filter when cycling through tags like tabs, forwards (`step` 1)
 * or backwards (-1), with "no filter" as a stop between the last tag and
 * the first: hidden tags are cleared; several shown tags narrow to the first
 * of them (in `tags`' order; the last, going backwards); one shown tag moves
 * to the next tag, or past the end to no filter; none starts at the first
 * tag (the last, going backwards).
 */
export function cycleTagFilter(
  filter: TagFilter,
  tags: ReadonlyArray<string>,
  step: 1 | -1 = 1
): TagFilter {
  const shown = tags.filter((tag) => filter.included.includes(tag))
  const cleared = { ...filter, included: [], excluded: [] }

  const start =
    step === 1 ? (shown[0] ?? tags[0]) : (shown.at(-1) ?? tags.at(-1))

  if (start === undefined) return cleared
  if (shown.length !== 1) return { ...cleared, included: [start] }

  const next = tags[tags.indexOf(start) + step]

  return next === undefined ? cleared : { ...cleared, included: [next] }
}

/** How many tags the filter shows, each on mod+1 to mod+5; the rest overflow into a menu. */
export const NUMBERED_TAGS = 5
