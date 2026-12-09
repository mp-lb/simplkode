import type { IntegrationId } from "@mp-lb/simplkode-app"
import { useAtom } from "jotai"
import { useMemo } from "react"
import { endRun } from "./endRun"
import { integrationCalls } from "./integrationCalls"
import type { IntegrationRun } from "./IntegrationRun"
import { integrationRunsAtom } from "./integrationRunsAtom"

/**
 * Every integration's latest run, and what any screen can do to them:
 * stop one, forget one, or forget every one that has ended.
 */
export function useIntegrationRuns() {
  const [runs, setRuns] = useAtom(integrationRunsAtom)

  const actions = useMemo(() => {
    const keep = (which: (id: IntegrationId, run: IntegrationRun) => boolean) =>
      setRuns((current) => {
        const kept: Partial<Record<IntegrationId, IntegrationRun>> = {}

        const entries = Object.entries(current) as Array<
          [IntegrationId, IntegrationRun]
        >

        for (const [id, run] of entries) if (which(id, run)) kept[id] = run

        return kept
      })

    return {
      /** Stops a run's call; a running run ends as stopped. */
      stop: (id: IntegrationId) => {
        const call = integrationCalls.get(id)

        integrationCalls.delete(id)
        call?.cancel()
        setRuns((current) => {
          const run = current[id]

          return run?.status === "running"
            ? { ...current, [id]: endRun(run, "stopped", "Stopped.") }
            : current
        })
      },
      dismiss: (id: IntegrationId) => keep((other) => other !== id),
      clearEnded: () => keep((_, run) => run.status === "running"),
    }
  }, [setRuns])

  return { runs, ...actions }
}
