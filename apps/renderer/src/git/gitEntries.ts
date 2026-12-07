import type { GitRepoStatus } from "@mp-lb/simplkode-app"
import type { GitEntry } from "./GitEntry"
import type { GitScope } from "./GitScope"

/**
 * The git list's rows: with more than one repo, "Commit all" (a chat's repos
 * only, while any has changes) and "Sync all" (usable once every repo is
 * clean) come first; then each repo.
 */
export function gitEntries(
  scope: GitScope,
  statuses: ReadonlyArray<GitRepoStatus>
): ReadonlyArray<GitEntry> {
  const repos = statuses.map((status) => ({ kind: "repo", status }) as const)
  if (statuses.length < 2) return repos

  const dirty = statuses.some((status) => status.changes.length > 0)
  const bulk: GitEntry[] = []
  if (scope._tag === "chat" && dirty)
    bulk.push({ kind: "commitAll", enabled: true })
  bulk.push({ kind: "syncAll", enabled: !dirty })

  return [...bulk, ...repos]
}
