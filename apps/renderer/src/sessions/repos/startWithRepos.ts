import type { SessionRepo } from "@mp-lb/simplcode-app"
import type {
  Access,
  ModelChoice,
  Prompt,
  SessionId,
} from "@mp-lb/simplcode-sessions"
import { type CallResult, callSessions } from "../../server/callSessions"
import type { SessionsConnection } from "../../server/SessionsConnection"
import type { RepoSelection } from "./lastReposAtom"

type Started = {
  readonly session: SessionId
  readonly repos: ReadonlyArray<SessionRepo>
}

/**
 * Starts a new chat on the repos picked for it: first gets them ready
 * (making a worktree of each, if asked), then starts the session with
 * instructions telling the agent where they are. With no repos, it just
 * starts the session.
 */
export async function startWithRepos(
  connection: SessionsConnection,
  input: {
    readonly prompt: Prompt
    readonly model: ModelChoice
    readonly access: Access
    readonly repos: RepoSelection
  }
): Promise<CallResult<Started>> {
  const prepared =
    input.repos.repoIds.length === 0
      ? ({ ok: true, value: { repos: [], instructions: "" } } as const)
      : await callSessions(
          connection.app.prepareSessionRepos({
            repoIds: input.repos.repoIds,
            worktrees: input.repos.worktrees,
          })
        )

  if (!prepared.ok) return prepared

  const started = await callSessions(
    connection.client.start({
      prompt: input.prompt,
      model: input.model,
      access: input.access,
      ...(prepared.value.instructions
        ? { instructions: prepared.value.instructions }
        : {}),
    })
  )

  if (!started.ok) return started

  return {
    ok: true,
    value: { session: started.value, repos: prepared.value.repos },
  }
}
