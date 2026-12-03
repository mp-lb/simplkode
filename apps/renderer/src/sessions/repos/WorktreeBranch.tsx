import type { RepoId } from "@mp-lb/simplcode-app"
import { useWorktrees } from "../../repos/worktrees/useWorktrees"

/**
 * ", on branch X" for the worktree at `path` of a repo, once its worktrees
 * have loaded; nothing while they load, if it's detached, or if it's gone.
 */
export function WorktreeBranch({
  repoId,
  path,
}: {
  repoId: RepoId
  path: string
}) {
  const { state } = useWorktrees(repoId)
  if (state.kind !== "loaded") return null

  const worktree = state.worktrees.find((w) => w.path === path)
  if (!worktree) return ", which is gone"
  if (worktree.branch === null) return ", detached"

  return (
    <>
      , on branch{" "}
      <span className="font-mono text-foreground">{worktree.branch}</span>
    </>
  )
}
