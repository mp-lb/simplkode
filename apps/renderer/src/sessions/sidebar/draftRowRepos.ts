import {
  repoTypeTraits,
  type Draft,
  type Repo,
  type RepoId,
} from "@mp-lb/simplkode-app"
import { sortRepos } from "../../ordering/sortRepos"
import type { RowRepo } from "./RowRepo"

/**
 * A draft's repos as its sidebar row shows them, in order: in a worktree if the draft
 * asks for worktrees and the repo can have one. Repos deleted since are
 * left out.
 */
export function draftRowRepos(
  draft: Draft,
  reposById: ReadonlyMap<RepoId, Repo>
): RowRepo[] {
  const repos = draft.repoIds.flatMap((id) => {
    const repo = reposById.get(id)
    if (!repo) return []
    return [
      {
        slug: repo.slug,
        worktree: draft.worktrees && repoTypeTraits[repo.type].worktrees,
      },
    ]
  })

  return sortRepos(repos)
}
