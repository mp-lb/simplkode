import type { IntegrationId, IntegrationOffer } from "@mp-lb/simplkode-app"
import { useSetAtom } from "jotai"
import { useMemo } from "react"
import { callSessions } from "../server/callSessions"
import { followStream } from "../server/followStream"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { applyIntegrationEvent } from "./applyIntegrationEvent"
import { endRun } from "./endRun"
import { integrationCalls } from "./integrationCalls"
import { integrationRunsAtom } from "./integrationRunsAtom"
import type { IntegrationRun } from "./IntegrationRun"
import { startRun } from "./startRun"
import { useIntegrationRuns } from "./useIntegrationRuns"

/** An integration's latest run, and starting, stopping, answering and dismissing it. */
export function useIntegrationRun(id: IntegrationId) {
  const connection = useSessionsConnection()
  const { runs, stop, dismiss } = useIntegrationRuns()
  const setRuns = useSetAtom(integrationRunsAtom)
  const run = runs[id] ?? null

  const actions = useMemo(() => {
    const update = (change: (run: IntegrationRun) => IntegrationRun) =>
      setRuns((current) => {
        const existing = current[id]

        return existing ? { ...current, [id]: change(existing) } : current
      })

    return {
      start: (offer: IntegrationOffer) => {
        if (!connection) return

        integrationCalls.get(id)?.cancel()
        integrationCalls.delete(id)
        setRuns((current) => ({ ...current, [id]: startRun(offer) }))

        const call = followStream(
          connection.app.runIntegration({ id, action: offer.action }),
          (event) => update((current) => applyIntegrationEvent(current, event))
        )

        integrationCalls.set(id, call)
        void call.done.then((outcome) => {
          if (integrationCalls.get(id) === call) integrationCalls.delete(id)

          if (outcome._tag === "failure") {
            console.error("An integration action's call failed", outcome.cause)
            update((current) =>
              endRun(
                current,
                "failed",
                "Lost touch with the local server. Try again."
              )
            )
          }
        })
      },
      stop: () => stop(id),
      answer: async (value: string) => {
        const current = runs[id]

        if (!connection || !current?.runId || !current.prompt) return

        update((latest) => ({ ...latest, prompt: null }))
        await callSessions(
          connection.app.answerIntegration({
            runId: current.runId,
            promptId: current.prompt.promptId,
            value,
          })
        )
      },
      dismiss: () => dismiss(id),
    }
  }, [connection, id, runs, setRuns, stop, dismiss])

  return { run, ...actions }
}
