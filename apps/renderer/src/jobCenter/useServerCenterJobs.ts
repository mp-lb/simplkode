import type { Job } from "@mp-lb/simplkode-app"
import { useAtomValue } from "jotai"
import { jobSummary } from "../jobs/jobSummary"
import { jobTitle } from "../jobs/jobTitle"
import { useJobs } from "../jobs/useJobs"
import { openChatAtom } from "../palette/openChatAtom"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { useSessionList } from "../sessions/data/useSessionList"
import type { CenterJob, CenterJobAction } from "./CenterJob"

const time = (iso: string | null) => (iso === null ? null : Date.parse(iso))

/** The server's background jobs, as the job center shows them. */
export function useServerCenterJobs(): ReadonlyArray<CenterJob> {
  const connection = useSessionsConnection()
  const openChat = useAtomValue(openChatAtom)?.openChat ?? null
  const sessions = new Map(useSessionList().map((s) => [s.id, s]))
  const jobs = useJobs()

  const call = (effect: Parameters<typeof callSessions>[0]) => async () => {
    const result = await callSessions(effect)
    return result.ok ? null : result.message
  }

  const actions = (job: Job): ReadonlyArray<CenterJobAction> => {
    if (!connection) return []
    const { app } = connection
    const dismiss = call(app.dismissJob({ id: job.id }))

    switch (job.state) {
      case "running":
        return [{ label: "Stop", run: dismiss }]
      case "failed":
        return [
          {
            label: "Try again",
            run: call(app.retryJob({ id: job.id, force: false })),
          },
          ...(job.problems.some((problem) => problem.reason === "dirty")
            ? [
                {
                  label: "Discard changes and clean up",
                  destructive: true,
                  run: call(app.retryJob({ id: job.id, force: true })),
                },
              ]
            : []),
          { label: "Dismiss", run: dismiss },
        ]
      case "done":
        return []
    }
  }

  return jobs.map((job) => {
    const chat =
      job.task.type === "clean_up_worktrees" ? job.task.sessionId : null

    return {
      key: `job:${job.id}`,
      title: jobTitle(job, sessions),
      detail: jobSummary(job),
      state: job.state,
      startedAt: Date.parse(job.startedAt),
      finishedAt: time(job.finishedAt),
      progress: job.progress,
      open: chat && openChat ? () => openChat(chat) : null,
      actions: actions(job),
    }
  })
}
