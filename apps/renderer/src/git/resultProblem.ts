import type { GitRepoResult } from "@mp-lb/simplcode-app"

const problems: Partial<Record<GitRepoResult["status"], string>> = {
  dirty: "Uncommitted changes",
  detached: "Not on a branch",
  failed: "Failed",
}

/**
 * What went wrong with a git result, in a few words, or null when nothing
 * did. Success isn't shown: the repo's refreshed state says it.
 */
export function resultProblem(result: GitRepoResult | null): string | null {
  return result ? (problems[result.status] ?? null) : null
}
