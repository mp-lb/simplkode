import type { Job } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useState } from "react"
import { Spinner } from "@/components/Spinner"
import { Button } from "@/components/ui/button"
import { useRepos } from "../repos/useRepos"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { CleanupProblemRow } from "./CleanupProblemRow"

/**
 * What a chat shows in place of its message box while its worktrees are
 * being cleaned up: a quiet line while it runs, and once it's stuck, what's
 * stuck and what can be done. Unarchiving stops the cleanup and brings the
 * message box back.
 */
export function CleanupJobPanel({ id, job }: { id: SessionId; job: Job }) {
  const connection = useSessionsConnection()
  const slugs = new Map(useRepos().map((repo) => [repo.id, repo.slug]))
  const [error, setError] = useState<string | null>(null)

  const call = (effect: Parameters<typeof callSessions>[0]) => {
    setError(null)
    void callSessions(effect).then((result) => {
      if (!result.ok) setError(result.message)
    })
  }

  const app = connection?.app
  const dirty = job.problems.some((problem) => problem.reason === "dirty")

  const unarchive = app ? (
    <Button
      type="button"
      size="sm"
      variant="outline"
      onClick={() => call(app.archive({ id, archived: false }))}
    >
      Unarchive
    </Button>
  ) : null

  if (job.state !== "failed")
    return (
      <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm text-muted-foreground">
        <Spinner label="Running" className="size-4" />
        <span className="flex-1">Archived. Removing its worktrees.</span>
        {unarchive}
      </div>
    )

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-destructive/40 p-3 text-sm"
    >
      <p className="font-medium">Couldn&apos;t remove its worktrees</p>
      {job.problems.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {job.problems.map((problem) => (
            <CleanupProblemRow
              key={problem.path}
              problem={problem}
              slug={slugs.get(problem.repoId) ?? null}
            />
          ))}
        </ul>
      ) : null}
      {job.error ? <p className="text-destructive">{job.error}</p> : null}
      {dirty ? (
        <p className="text-muted-foreground">
          To keep the changes, unarchive the chat and ask the agent to commit
          them, then archive it again.
        </p>
      ) : null}
      {error ? <p className="text-destructive">{error}</p> : null}
      {app ? (
        <div className="flex flex-wrap justify-end gap-2">
          {unarchive}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => call(app.dismissJob({ id: job.id }))}
          >
            Dismiss
          </Button>
          {dirty ? (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={() => call(app.retryJob({ id: job.id, force: true }))}
            >
              Discard changes and clean up
            </Button>
          ) : null}
          <Button
            type="button"
            size="sm"
            onClick={() => call(app.retryJob({ id: job.id, force: false }))}
          >
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  )
}
