import type { GitRepoStatus } from "@mp-lb/simplcode-app"

/** A repo's state in a few words: ahead and behind, then its changes or "Clean". */
export function rowSummary(status: GitRepoStatus): string {
  if (status.error) return "Couldn't read"
  const count = status.changes.length

  const parts = [
    status.ahead ? `↑${status.ahead}` : null,
    status.behind ? `↓${status.behind}` : null,
    count ? `${count} change${count === 1 ? "" : "s"}` : "Clean",
  ]

  return parts.filter(Boolean).join(" ")
}
