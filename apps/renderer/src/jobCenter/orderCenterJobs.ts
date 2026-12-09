import type { CenterJob } from "./CenterJob"

const needsUser = (job: CenterJob) => job.state === "failed"

const ended = (job: CenterJob) =>
  job.state === "done" || job.state === "stopped"

/**
 * The job center's order: stuck jobs first, then running ones, then the
 * rest, each newest first.
 */
export function orderCenterJobs(
  jobs: ReadonlyArray<CenterJob>
): ReadonlyArray<CenterJob> {
  const rank = (job: CenterJob) => (needsUser(job) ? 0 : ended(job) ? 2 : 1)
  const latest = (job: CenterJob) => job.finishedAt ?? job.startedAt

  return jobs.toSorted((a, b) => rank(a) - rank(b) || latest(b) - latest(a))
}
