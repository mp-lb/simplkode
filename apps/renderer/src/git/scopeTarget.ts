import type { GitTarget, RepoId } from "@mp-lb/simplkode-app"
import type { GitScope } from "./GitScope"

/**
 * The server's target for some of a scope's repos (for a chat, they must be
 * its). A single repo is its own checkout, as with every repo.
 */
export function scopeTarget(
  scope: GitScope,
  repoIds: ReadonlyArray<RepoId>
): GitTarget {
  return scope._tag === "chat"
    ? { _tag: "session", sessionId: scope.sessionId, repoIds }
    : { _tag: "all", repoIds }
}
