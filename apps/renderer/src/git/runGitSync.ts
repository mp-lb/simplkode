import type { GitRepoResult, GitTarget } from "@mp-lb/simplkode-app"
import type { CallResult } from "../server/CallResult"
import { followStream } from "../server/followStream"
import type { SessionsConnection } from "../server/SessionsConnection"
import { toCallResult } from "../server/toCallResult"

/** Syncs the targeted repos, passing on each repo's result as it arrives. */
export function runGitSync(
  connection: SessionsConnection,
  input: { readonly target: GitTarget; readonly publish: boolean },
  onResult: (result: GitRepoResult) => void
): Promise<CallResult<void>> {
  return followStream(connection.app.gitSync(input), onResult).done.then(
    toCallResult
  )
}
