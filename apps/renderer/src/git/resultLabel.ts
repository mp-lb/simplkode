import type { GitRepoResult } from "@mp-lb/simplcode-app"

/** A git result's status in a few words, and whether it went wrong. */
export function resultLabel(status: GitRepoResult["status"]): {
  readonly text: string
  readonly bad: boolean
} {
  const labels: Record<GitRepoResult["status"], [string, boolean]> = {
    synced: ["Synced", false],
    published: ["Published", false],
    needs_publish: ["No upstream", false],
    dirty: ["Uncommitted changes", true],
    detached: ["Not on a branch", true],
    committed: ["Committed", false],
    nothing_to_commit: ["Nothing to commit", false],
    failed: ["Failed", true],
  }

  const [text, bad] = labels[status]

  return { text, bad }
}
