import type { CenterJob } from "./CenterJob"

/** How long a job runs before the job center bothers the user with it. */
export const QUIET_MS = 2000

/**
 * Whether the job center shows a job, so the many quick jobs never add
 * noise: one that fails or is stopped always shows; one that runs shows
 * once it's taken `QUIET_MS`; one that's done, if it took that long.
 */
export function shownInCenter(job: CenterJob, now: number): boolean {
  switch (job.state) {
    case "failed":
    case "stopped":
      return true
    case "running":
      return now - job.startedAt >= QUIET_MS
    case "done":
      return (job.finishedAt ?? now) - job.startedAt >= QUIET_MS
  }
}
