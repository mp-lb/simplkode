import type { Job } from "@mp-lb/simplcode-app"
import { useAtom, useAtomValue } from "jotai"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Progress } from "@/components/ui/progress"
import { openChatAtom } from "../palette/openChatAtom"
import { useRepos } from "../repos/useRepos"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useSessionList } from "../sessions/data/useSessionList"
import { CleanupProblemRow } from "./CleanupProblemRow"
import { jobTitle } from "./jobTitle"
import { openJobAtom } from "./openJobAtom"
import { useJobs } from "./useJobs"

const kinds: Record<Job["task"]["type"], string> = {
  clean_up_worktrees: "Removing this archived chat's worktrees",
  delete_archived_chats: "Deleting archived chats for good",
}

/**
 * A background job's details, opened from its row in Cleaning up: how it
 * stands, when it started, how far it has got, and what's stuck, with what
 * can be done about it. It closes once the job is done.
 */
export function JobDialog() {
  const [id, setId] = useAtom(openJobAtom)
  const job = useJobs().find((j) => j.id === id) ?? null

  return (
    <Dialog
      open={job !== null}
      onOpenChange={(open) => {
        if (!open) setId(null)
      }}
    >
      <DialogContent size="sm">
        {job ? (
          <JobDetails key={job.id} job={job} onDone={() => setId(null)} />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}

function JobDetails({ job, onDone }: { job: Job; onDone: () => void }) {
  const connection = useSessionsConnection()
  const openChat = useAtomValue(openChatAtom)?.openChat
  const sessions = new Map(useSessionList().map((s) => [s.id, s]))
  const slugs = new Map(useRepos().map((repo) => [repo.id, repo.slug]))
  const [error, setError] = useState<string | null>(null)

  const call = (effect: Parameters<typeof callSessions>[0]) => {
    setError(null)
    void callSessions(effect).then((result) => {
      if (!result.ok) setError(result.message)
    })
  }

  const retry = (force: boolean) => {
    if (connection) call(connection.app.retryJob({ id: job.id, force }))
  }

  const dismiss = () => {
    if (connection) call(connection.app.dismissJob({ id: job.id }))
    onDone()
  }

  const failed = job.state === "failed"
  const dirty = job.problems.some((problem) => problem.reason === "dirty")

  const chatId =
    job.task.type === "clean_up_worktrees" ? job.task.sessionId : null

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{jobTitle(job, sessions)}</DialogTitle>
        <DialogDescription>{kinds[job.task.type]}</DialogDescription>
      </DialogHeader>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-muted-foreground">Status</dt>
        <dd>{failed ? "Stuck" : "Running"}</dd>
        <dt className="text-muted-foreground">Started</dt>
        <dd>{new Date(job.startedAt).toLocaleString()}</dd>
      </dl>
      {job.progress && job.progress.total > 0 ? (
        <Progress
          aria-label="Progress"
          value={(job.progress.done / job.progress.total) * 100}
        >
          <span className="text-sm text-muted-foreground">
            {job.progress.done} of {job.progress.total}
          </span>
        </Progress>
      ) : null}
      {job.problems.length > 0 ? (
        <ul className="flex flex-col gap-2 text-sm">
          {job.problems.map((problem) => (
            <CleanupProblemRow
              key={problem.path}
              problem={problem}
              slug={slugs.get(problem.repoId) ?? null}
            />
          ))}
        </ul>
      ) : null}
      {dirty ? (
        <p className="text-sm text-muted-foreground">
          To keep the changes, open the chat, reply and ask the agent to commit
          them, then archive it again.
        </p>
      ) : null}
      {job.error ? (
        <p className="text-sm text-destructive">{job.error}</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        {chatId && openChat ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              onDone()
              openChat(chatId)
            }}
          >
            Open chat
          </Button>
        ) : null}
        {failed ? (
          <>
            <Button type="button" variant="outline" onClick={dismiss}>
              Dismiss
            </Button>
            {dirty ? (
              <Button
                type="button"
                variant="destructive"
                onClick={() => retry(true)}
              >
                Discard changes and clean up
              </Button>
            ) : null}
            <Button type="button" onClick={() => retry(false)}>
              Try again
            </Button>
          </>
        ) : (
          <Button type="button" variant="outline" onClick={onDone}>
            Close
          </Button>
        )}
      </DialogFooter>
    </div>
  )
}
