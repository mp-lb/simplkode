import type { RepoId } from "@mp-lb/simplcode-app"

/** The repos a new chat works on, and whether in new worktrees. */
export type RepoSelection = {
  readonly repoIds: ReadonlyArray<RepoId>
  readonly worktrees: boolean
}
