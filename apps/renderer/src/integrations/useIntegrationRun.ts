import type { IntegrationId, IntegrationOffer } from "@mp-lb/simplcode-app"
import * as Cause from "effect/Cause"
import * as Effect from "effect/Effect"
import * as Exit from "effect/Exit"
import * as Fiber from "effect/Fiber"
import * as Stream from "effect/Stream"
import { useAtom } from "jotai"
import { useMemo } from "react"
import { callSessions } from "../server/callSessions"
import { useSessionsConnection } from "../server/useSessionsConnection"
import { applyIntegrationEvent } from "./applyIntegrationEvent"
import type { IntegrationRun } from "./IntegrationRun"
import { integrationRunsAtom } from "./integrationRunsAtom"
import { startRun } from "./startRun"

/** Each integration's running call, so it can be stopped from any screen. */
const running = new Map<IntegrationId, Fiber.Fiber<void, unknown>>()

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
      const fiber = running.get(id)

      running.delete(id)
      if (fiber) Effect.runFork(Fiber.interrupt(fiber))
    }

    return {
      start: (offer: IntegrationOffer) => {
        if (!connection) return

        stop()
        setRuns((current) => ({ ...current, [id]: startRun(offer) }))

        const fiber = Effect.runFork(
          connection.app
            .runIntegration({ id, action: offer.action })
            .pipe(
              Stream.runForEach((event) =>
                Effect.sync(() =>
                  update((current) => applyIntegrationEvent(current, event))
                )
              )
            )
        )

        running.set(id, fiber)
        fiber.addObserver((exit) => {
          if (running.get(id) === fiber) running.delete(id)

          if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
            console.error("An integration action's call failed", exit.cause)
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
