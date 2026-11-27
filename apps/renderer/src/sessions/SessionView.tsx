import {
  AuthOrchestrationOperateScope,
  type EnvironmentId,
  type ThreadId,
} from "@mp-lb/simplcode-contracts"
import { scopeThreadRef } from "@mp-lb/simplcode-client-runtime/environment"
import { useMemo, useState } from "react"
import { useThreadProjection } from "~/state/entities"
import { useEnvironmentScope } from "~/state/session"
import { useOrchestrationCommand } from "~/state/use-orchestration-command"
import { threadEnvironment } from "~/state/threads"
import { deriveTimelineEntriesFromVisibleTurnItems } from "~/session-logic"
import { newMessageId } from "~/lib/utils"
import { DEFAULT_INTERACTION_MODE, DEFAULT_RUNTIME_MODE } from "~/types"
import { MessageComposer } from "./MessageComposer"
import { runningStatuses } from "./runningStatuses"
import { TimelineRow } from "./TimelineRow"

/** A session: its timeline, and a composer for follow-ups and stopping. */
export function SessionView({
  environmentId,
  threadId,
}: {
  environmentId: EnvironmentId
  threadId: ThreadId
}) {
  const ref = useMemo(
    () => scopeThreadRef(environmentId, threadId),
    [environmentId, threadId]
  )
  const thread = useThreadProjection(ref)
  // Also keeps the session (and its grants) loaded for T3's command checks.
  const canOperate = useEnvironmentScope(
    environmentId,
    AuthOrchestrationOperateScope
  )
  const startTurn = useOrchestrationCommand(threadEnvironment.startTurn, {
    reportFailure: false,
  })
  const interruptTurn = useOrchestrationCommand(
    threadEnvironment.interruptTurn,
    {
      reportFailure: false,
    }
  )
  const [error, setError] = useState<string | null>(null)

  const projection = thread?.projection
  const entries = useMemo(
    () =>
      projection
        ? deriveTimelineEntriesFromVisibleTurnItems({
            visibleTurnItems: projection.visibleTurnItems,
            optimisticMessages: [],
            attempts: projection.attempts,
            nodes: projection.nodes,
            plans: projection.plans,
          })
        : [],
    [projection]
  )
  const running =
    projection?.runs.some((run) => runningStatuses.has(run.status)) ?? false

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="flex min-w-0 items-center gap-2 border-b px-4 py-2">
        <h1 className="truncate text-sm font-medium">
          {projection?.thread.title ?? "Session"}
        </h1>
      </header>
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-4">
          {entries.map((entry) => (
            <TimelineRow key={entry.id} entry={entry} />
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl p-4 pt-0">
        {error ? (
          <p role="alert" className="mb-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <MessageComposer
          placeholder={
            !canOperate
              ? "Signing in…"
              : running
                ? "Steer or queue a message…"
                : "Reply…"
          }
          disabled={!canOperate}
          running={running}
          onStop={() =>
            void interruptTurn({ environmentId, input: { threadId } })
          }
          onSend={async (text) => {
            setError(null)
            const result = await startTurn({
              environmentId,
              input: {
                threadId,
                message: {
                  messageId: newMessageId(),
                  role: "user",
                  text,
                  attachments: [],
                },
                runtimeMode: DEFAULT_RUNTIME_MODE,
                interactionMode: DEFAULT_INTERACTION_MODE,
                createdAt: new Date().toISOString(),
              },
            })

            if (result._tag === "Success") return true

            setError("The message couldn't be sent.")

            return false
          }}
        />
      </div>
    </div>
  )
}
