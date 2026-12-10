import type { Job } from "@mp-lb/simplkode-app"

/** One line on how a job stands, under its title. */
export function jobSummary(job: Job): string {
  const cleanup = job.task.type !== "delete_archived_chats"

  switch (job.state) {
    case "failed":
      return cleanup
        ? "Couldn't remove its worktrees"
        : "Couldn't delete them all"
    case "done":
      return cleanup
        ? "Worktrees removed"
        : `${job.progress?.done ?? 0} deleted`
    case "running":
      if (cleanup) return "Removing worktrees"
      return job.progress
        ? `${job.progress.done} of ${job.progress.total} deleted`
        : "Starting"
  }
}
