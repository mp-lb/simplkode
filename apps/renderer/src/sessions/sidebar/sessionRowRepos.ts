import type { Repo, RepoId, SessionLabels } from "@mp-lb/simplcode-app"
import { sortRepos } from "../../ordering/sortRepos"
import type { RowRepo } from "./RowRepo"

/**
 * A session's repos as its sidebar row shows them, in order, each in a
 * worktree or not. Repos deleted since are left out.
 */
export function sessionRowRepos(
  labels: SessionLabels | undefined,
  reposById: ReadonlyMap<RepoId, Repo>
): RowRepo[] {
  return sortRepos(
    (labels?.repos ?? []).flatMap((link) => {
      const repo = reposById.get(link.id)
      return repo ? [{ slug: repo.slug, worktree: link.worktree !== null }] : []
    })
  )
}
