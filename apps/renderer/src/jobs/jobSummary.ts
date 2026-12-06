import type { Job } from "@mp-lb/simplcode-app"

/** One line on how a job stands, under its title. */
export function jobSummary(job: Job): string {
  if (job.state === "failed")
    return job.task.type === "clean_up_worktrees"
      ? "Couldn't remove its worktrees"
      : "Couldn't delete them all"

  if (job.task.type === "clean_up_worktrees") return "Removing worktrees"

  return job.progress
    ? `${job.progress.done} of ${job.progress.total} deleted`
    : "Starting"
}
