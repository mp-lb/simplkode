import { isActiveJob, type Job } from "@mp-lb/simplkode-app"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useJobs } from "./useJobs"

/** The running or stuck job cleaning up a chat's worktrees, or null. */
export function useCleanupJob(id: SessionId): Job | null {
  return (
    useJobs().find(
      (job) =>
        isActiveJob(job) &&
        job.task.type === "clean_up_worktrees" &&
        job.task.sessionId === id
    ) ?? null
  )
}
