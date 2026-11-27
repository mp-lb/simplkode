import {
  AuthOrchestrationOperateScope,
  DEFAULT_RUNTIME_MODE,
  type EnvironmentId,
  type ThreadId,
} from "@mp-lb/simplcode-contracts"
import { scopeThreadRef } from "@mp-lb/simplcode-client-runtime/environment"
import { useMemo, useState } from "react"
import { deriveTimelineEntriesFromVisibleTurnItems } from "~/session-logic"
import { useThreadProjection } from "~/state/entities"
import { useEnvironmentScope } from "~/state/session"
import { SessionComposer } from "./SessionComposer"
import { ApprovalCard } from "./approvals/ApprovalCard"
import { usePendingApprovals } from "./approvals/usePendingApprovals"
import { useRespondToApproval } from "./approvals/useRespondToApproval"
import { runningStatuses } from "./runningStatuses"
import { TimelineRow } from "./timeline/TimelineRow"

/** A session: its timeline, any approval it waits on, and its composer. */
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
  const [error, setError] = useState<string | null>(null)
  const projection = thread?.projection
  const approvals = usePendingApprovals(projection)
  const approval = approvals[0]
  const { respond, responding } = useRespondToApproval(environmentId, threadId)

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
            <TimelineRow
              key={entry.id}
              environmentId={environmentId}
              entry={entry}
            />
          ))}
        </div>
      </div>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-2 p-4 pt-0">
        {approval ? (
          <ApprovalCard
            approval={approval}
            responding={responding.has(approval.requestId)}
            disabled={!canOperate}
            onRespond={(decision) => {
              void respond(approval.requestId, decision).then((ok) => {
                if (!ok) setError("The approval couldn't be sent.")
              })
            }}
          />
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <SessionComposer
          environmentId={environmentId}
          threadId={threadId}
          modelSelection={projection?.thread.modelSelection ?? null}
          runtimeMode={projection?.thread.runtimeMode ?? DEFAULT_RUNTIME_MODE}
          canOperate={canOperate}
          running={running}
          onError={setError}
        />
      </div>
    </div>
  )
}
