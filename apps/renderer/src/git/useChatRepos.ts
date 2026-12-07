import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useRepos } from "../repos/useRepos"
import { useSessionLabels } from "../sessions/data/useSessionLabels"
import type { ChatRepo } from "./ChatRepo"

/** A chat's repos that still exist, in the repos' order (as the server lists them). */
export function useChatRepos(
  sessionId: SessionId | null
): ReadonlyArray<ChatRepo> {
  const repos = useRepos()
  const links = useSessionLabels().get(sessionId ?? ("" as SessionId))?.repos

  if (!sessionId || !links) return []

  return repos.flatMap((repo) => {
    const link = links.find((entry) => entry.id === repo.id)

    return link ? [{ repo, worktree: link.worktree }] : []
  })
}
