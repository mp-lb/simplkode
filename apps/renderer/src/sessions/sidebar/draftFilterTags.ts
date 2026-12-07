import type { Draft, Repo, RepoId } from "@mp-lb/simplcode-app"

/**
 * What the tag filter matches a draft by: its repos' slugs, which count as
 * tags, then its own tags, each once. Repos deleted since are left out.
 */
export function draftFilterTags(
  draft: Pick<Draft, "repoIds" | "tags">,
  reposById: ReadonlyMap<RepoId, Repo>
): ReadonlyArray<string> {
  const slugs = draft.repoIds.flatMap((id) => reposById.get(id)?.slug ?? [])

  return [...new Set([...slugs, ...draft.tags])]
}
