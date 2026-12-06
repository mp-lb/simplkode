import type { GitTarget, RepoId } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useRepos } from "../repos/useRepos"
import { GitCommitMessage } from "./GitCommitMessage"
import { GitCommitRun } from "./GitCommitRun"
import { GitRepoPicker } from "./GitRepoPicker"
import { GitStatusRun } from "./GitStatusRun"
import { GitSyncRun } from "./GitSyncRun"
import type { GitWorkflow } from "./GitWorkflow"
import { useChatRepos } from "./useChatRepos"
import { WorkflowSection } from "./WorkflowSection"

/**
 * A git action as one form that grows as you answer it: which of the chat's
 * repos (when it has more than one), the commit message (to commit), then
 * the results, then Close.
 */
export function GitWorkflowBody({
  workflow,
  onClose,
}: {
  workflow: GitWorkflow
  onClose: () => void
}) {
  const { action, scope } = workflow
  const sessionId = scope._tag === "chat" ? scope.sessionId : null
  const chatRepos = useChatRepos(sessionId)
  const allRepos = useRepos()
  const [picked, setPicked] = useState<ReadonlyArray<RepoId> | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  if (sessionId && chatRepos.length === 0)
    return <p className="text-muted-foreground">This chat has no repos.</p>

  const needsPick = sessionId !== null && chatRepos.length > 1

  const repoIds =
    sessionId === null
      ? null
      : needsPick
        ? picked
        : chatRepos.map(({ repo }) => repo.id)

  const picking = sessionId !== null && repoIds === null

  const ready =
    !picking && (action !== "commit" || (repoIds !== null && message !== null))

  const target: GitTarget =
    sessionId === null
      ? { _tag: "all" }
      : { _tag: "session", sessionId, repoIds: repoIds ?? [] }

  const rows =
    sessionId === null
      ? allRepos.map((repo) => ({ repoId: repo.id, slug: repo.slug }))
      : chatRepos
          .filter(({ repo }) => repoIds?.includes(repo.id))
          .map(({ repo }) => ({ repoId: repo.id, slug: repo.slug }))

  const finish = () => setDone(true)

  return (
    <>
      {needsPick ? (
        <WorkflowSection title="Repos">
          {picked ? (
            <p>
              {picked.length === chatRepos.length && picked.length > 1
                ? `All ${picked.length} repos`
                : rows.map((row) => row.slug).join(", ")}
            </p>
          ) : (
            <GitRepoPicker
              repos={chatRepos}
              allowAll={action !== "commit"}
              onPick={setPicked}
            />
          )}
        </WorkflowSection>
      ) : null}
      {action === "commit" && !picking ? (
        <WorkflowSection title="Message">
          {message ? (
            <p>{message}</p>
          ) : (
            <GitCommitMessage onSubmit={setMessage} />
          )}
        </WorkflowSection>
      ) : null}
      {ready ? (
        <WorkflowSection
          title={
            action === "status"
              ? "Status"
              : action === "sync"
                ? "Sync"
                : "Commit"
          }
        >
          {action === "status" ? (
            <GitStatusRun target={target} onDone={finish} />
          ) : action === "sync" ? (
            <GitSyncRun target={target} rows={rows} onDone={finish} />
          ) : sessionId && rows[0] && message ? (
            <GitCommitRun
              sessionId={sessionId}
              repoId={rows[0].repoId}
              slug={rows[0].slug}
              message={message}
              onDone={finish}
            />
          ) : null}
        </WorkflowSection>
      ) : null}
      {done ? (
        <Button
          size="sm"
          autoFocus
          className="justify-self-end"
          onClick={onClose}
        >
          Close
        </Button>
      ) : null}
    </>
  )
}
