import { useSessionsConnection } from "../server/useSessionsConnection"
import { callSessions } from "../server/callSessions"
import { useNow } from "../sessions/sidebar/useNow"
import type { CenterJob } from "./CenterJob"
import { orderCenterJobs } from "./orderCenterJobs"
import { QUIET_MS, shownInCenter } from "./shownInCenter"
import { useIntegrationCenterJobs } from "./useIntegrationCenterJobs"
import { useServerCenterJobs } from "./useServerCenterJobs"
import { useSetupCenterJobs } from "./useSetupCenterJobs"

/**
 * Every job the job center shows, stuck first, then running, then ended,
 * leaving out quick ones (`shownInCenter`), and clearing the ended ones.
 */
export function useCenterJobs(): {
  readonly jobs: ReadonlyArray<CenterJob>
  /** The time they were picked at. */
  readonly now: number
  readonly clear: () => void
} {
  const connection = useSessionsConnection()
  const server = useServerCenterJobs()
  const integrations = useIntegrationCenterJobs()
  const setups = useSetupCenterJobs()
  const all = [...server, ...integrations.jobs, ...setups.jobs]

  // Wakes when a running job has been going long enough to show.
  const now = useNow((at) => {
    const next = all
      .filter((job) => job.state === "running")
      .map((job) => job.startedAt + QUIET_MS)
      .filter((due) => due > at)

    return next.length > 0 ? Math.min(...next) : null
  })

  const clear = () => {
    if (connection) void callSessions(connection.app.clearFinishedJobs())
    integrations.clearEnded()
    setups.clearEnded()
  }

  return {
    jobs: orderCenterJobs(all.filter((job) => shownInCenter(job, now))),
    now,
    clear,
  }
}
