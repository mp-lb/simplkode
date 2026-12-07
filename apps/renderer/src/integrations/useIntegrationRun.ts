import type { IntegrationId, IntegrationOffer } from "@mp-lb/simplkode-app"
import { useAtom } from "jotai"
import { useMemo } from "react"
import { callSessions } from "../server/callSessions"
import type { FollowedStream } from "../server/FollowedStream"
import { followStream } from "../server/followStream"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { applyIntegrationEvent } from "./applyIntegrationEvent"
import type { IntegrationRun } from "./IntegrationRun"
import { integrationRunsAtom } from "./integrationRunsAtom"
import { startRun } from "./startRun"

/** Each integration's running call, so it can be stopped from any screen. */
const running = new Map<IntegrationId, FollowedStream>()

/** An integration's latest run, and starting, stopping, answering and dismissing it. */
export function useIntegrationRun(id: IntegrationId) {
  const connection = useSessionsConnection()
  const [runs, setRuns] = useAtom(integrationRunsAtom)
  const run = runs[id] ?? null

  const actions = useMemo(() => {
    const update = (change: (run: IntegrationRun) => IntegrationRun) =>
      setRuns((current) => {
        const existing = current[id]

        return existing ? { ...current, [id]: change(existing) } : current
      })

    const stop = () => {
      const call = running.get(id)

      running.delete(id)
      call?.cancel()
    }

    return {
      start: (offer: IntegrationOffer) => {
        if (!connection) return

        stop()
        setRuns((current) => ({ ...current, [id]: startRun(offer) }))

        const call = followStream(
          connection.app.runIntegration({ id, action: offer.action }),
          (event) => update((current) => applyIntegrationEvent(current, event))
        )

        running.set(id, call)
        void call.done.then((outcome) => {
          if (running.get(id) === call) running.delete(id)

          if (outcome._tag === "failure") {
            console.error("An integration action's call failed", outcome.cause)
            update((current) => ({
              ...current,
              status: "failed",
              progress: null,
              prompt: null,
              outcome: "Lost touch with the local server. Try again.",
            }))
          }
        })
      },
      stop: () => {
        stop()
        update((current) =>
          current.status === "running"
            ? {
                ...current,
                status: "stopped",
                progress: null,
                prompt: null,
                outcome: "Stopped.",
              }
            : current
        )
      },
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
      dismiss: () =>
        setRuns((current) => {
          const rest = { ...current }

          delete rest[id]

          return rest
        }),
    }
  }, [connection, id, runs, setRuns])

  return { run, ...actions }
}
