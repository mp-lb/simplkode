import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplcode-app"

/**
 * What the tag filter matches a chat by: its repos' slugs, which count as
 * tags, then its own tags, each once. Repos deleted since are left out.
 */
export function chatFilterTags(
  labels: SessionLabels | undefined,
  reposById: ReadonlyMap<RepoId, Repo>
): ReadonlyArray<string> {
  const slugs = (labels?.repos ?? []).flatMap(
    (link) => reposById.get(link.id)?.slug ?? []
  )

  return [...new Set([...slugs, ...(labels?.tags ?? [])])]
}
