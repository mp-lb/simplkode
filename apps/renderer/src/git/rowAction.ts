import type { GitRepoStatus } from "@mp-lb/simplcode-app"

/** What a repo's row does: commit its changes, else sync it, or publish a branch with no upstream. */
export type RowAction = "commit" | "sync" | "publish"

/** The repo's action, or null when there's none (its status couldn't be read, or it isn't on a branch). */
export function rowAction(status: GitRepoStatus): RowAction | null {
  if (status.error) return null
  if (status.changes.length > 0) return "commit"
  if (status.branch === null) return null

  return status.upstream ? "sync" : "publish"
}
