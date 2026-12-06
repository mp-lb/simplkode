import type { GitRepoResult, GitTarget } from "@mp-lb/simplcode-app"
import * as Effect from "effect/Effect"
import * as Stream from "effect/Stream"
import { callSessions, type CallResult } from "../server/callSessions"
import type { SessionsConnection } from "../server/SessionsConnection"

/** Syncs the targeted repos, passing on each repo's result as it arrives. */
export function runGitSync(
  connection: SessionsConnection,
  input: { readonly target: GitTarget; readonly publish: boolean },
  onResult: (result: GitRepoResult) => void
): Promise<CallResult<void>> {
  return callSessions(
    connection.app
      .gitSync(input)
      .pipe(Stream.runForEach((result) => Effect.sync(() => onResult(result))))
  )
}
