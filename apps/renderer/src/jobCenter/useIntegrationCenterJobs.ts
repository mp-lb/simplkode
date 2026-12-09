import type { IntegrationId } from "@mp-lb/simplkode-app"
import { useSetAtom } from "jotai"
import type { IntegrationRun } from "../integrations/IntegrationRun"
import { useIntegrationRuns } from "../integrations/useIntegrationRuns"
import { useIntegrations } from "../integrations/useIntegrations"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import type { CenterJob } from "./CenterJob"

const detail = (run: IntegrationRun) =>
  run.status === "running"
    ? run.prompt
      ? "Waiting for you"
      : (run.progress ?? "Starting")
    : (run.outcome ?? "")

/**
 * The integration center's runs, as the job center shows them: their full
 * detail stays on the integration's card, which opening one shows.
 */
export function useIntegrationCenterJobs(): {
  readonly jobs: ReadonlyArray<CenterJob>
  readonly clearEnded: () => void
} {
  const { runs, stop, clearEnded } = useIntegrationRuns()
  const names = new Map(useIntegrations().map((i) => [i.id, i.name]))
  const setOpenDialog = useSetAtom(openDialogAtom)

  const jobs = (
    Object.entries(runs) as Array<[IntegrationId, IntegrationRun]>
  ).map(
    ([id, run]): CenterJob => ({
      key: `integration:${id}`,
      title: `${run.label}: ${names.get(id) ?? id}`,
      detail: detail(run),
      state: run.status,
      startedAt: run.startedAt,
      finishedAt: run.finishedAt,
      progress: null,
      open: () => setOpenDialog("integrations"),
      actions:
        run.status === "running"
          ? [{ label: "Stop", run: () => stop(id) }]
          : [],
    })
  )

  return { jobs, clearEnded }
}
