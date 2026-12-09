import type { DraftField, Repo } from "@mp-lb/simplkode-app"
import { sortTags } from "../../ordering/sortTags"
import type { TagFilter } from "../sidebar/tagFilter"
import type { DraftSetup } from "./DraftSetup"

const blank: DraftSetup = {
  label: null,
  tags: [],
  repoIds: [],
  worktrees: false,
  model: null,
  notes: "",
  userSet: [],
}

/**
 * Starting setup for a fresh new chat given the sidebar's active tag filter.
 * Inherits the included repos and tags only when the filter is unambiguous
 * (a single included tag or repo, or "all" match mode); multi-select "any"
 * filters and exclusions are left blank. Inherited fields count as set by
 * the user so preparation doesn't overwrite them out of the active view.
 */
export function inheritedFilterSetup(
  filter: TagFilter,
  repos: ReadonlyArray<Repo>,
  knownTags: ReadonlySet<string>
): DraftSetup {
  const repoSlugs = new Set(repos.map((repo) => repo.slug))

  const active = filter.included.filter(
    (tag) => repoSlugs.has(tag) || knownTags.has(tag)
  )

  if (active.length === 0) return blank
  if (active.length > 1 && filter.match !== "all") return blank

  const repoIds = repos
    .filter((repo) => active.includes(repo.slug))
    .map((repo) => repo.id)

  const tags = sortTags(active.filter((tag) => !repoSlugs.has(tag)))

  const userSet: DraftField[] = []
  if (repoIds.length > 0) userSet.push("repos")
  if (tags.length > 0) userSet.push("tags")

  return { ...blank, tags, repoIds, userSet }
}
