import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplcode-app"
import type { RowRepo } from "./RowRepo"

/**
 * A session's repos as its sidebar row shows them, each in a worktree or
 * not. Repos deleted since are left out.
 */
export function sessionRowRepos(
  labels: SessionLabels | undefined,
  reposById: ReadonlyMap<RepoId, Repo>
): RowRepo[] {
  return (labels?.repos ?? []).flatMap((link) => {
    const repo = reposById.get(link.id)
    return repo ? [{ slug: repo.slug, worktree: link.worktree !== null }] : []
  })
}
