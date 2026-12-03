import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useState } from "react"
import { Spinner } from "@/components/Spinner"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useRepos } from "../../repos/useRepos"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"
import { CleanupProblemRow } from "./CleanupProblemRow"

/**
 * An archived chat's worktree cleanup, above its composer: a quiet note
 * while it runs, and once it's stuck, the worktrees it couldn't remove and
 * what to do about them. Changes can be discarded, or kept by replying
 * (which unarchives the chat) and asking the agent to commit them.
 */
export function SessionCleanupCard({ id }: { id: SessionId }) {
  const connection = useSessionsConnection()
  const cleanup = useSessionLabels().get(id)?.cleanup ?? null
  const slugs = new Map(useRepos().map((repo) => [repo.id, repo.slug]))
  const [error, setError] = useState<string | null>(null)

  if (!cleanup) return null

  if (cleanup.state === "cleaning")
    return (
      <p
        aria-live="polite"
        className="flex items-center gap-2 text-xs text-muted-foreground"
      >
        <Spinner label="Cleaning up" className="size-3.5" />
        Cleaning up this chat's worktrees…
      </p>
    )

  const cleanUp = (force: boolean) => {
    if (!connection) return
    setError(null)
    void callSessions(connection.app.cleanUp({ id, force })).then((result) => {
      if (!result.ok) setError(result.message)
    })
  }

  const dirty = cleanup.problems.some((problem) => problem.reason === "dirty")

  return (
    <Card aria-live="polite" aria-label="Cleanup">
      <CardHeader>
        <CardTitle>Couldn't clean up this chat's worktrees</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <ul className="flex flex-col gap-2">
          {cleanup.problems.map((problem) => (
            <CleanupProblemRow
              key={problem.path}
              problem={problem}
              slug={slugs.get(problem.repoId) ?? null}
            />
          ))}
        </ul>
        {dirty ? (
          <p className="text-muted-foreground">
            To keep the changes, reply and ask the agent to commit them, then
            archive the chat again.
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        ) : null}
      </CardContent>
      <CardFooter className="justify-end gap-2">
        {dirty ? (
          <Button
            type="button"
            variant="destructive"
            onClick={() => cleanUp(true)}
          >
            Discard changes and clean up
          </Button>
        ) : null}
        <Button type="button" variant="outline" onClick={() => cleanUp(false)}>
          Try again
        </Button>
      </CardFooter>
    </Card>
  )
}
