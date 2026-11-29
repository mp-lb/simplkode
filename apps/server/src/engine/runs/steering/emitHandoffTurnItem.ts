import * as Effect from "effect/Effect";
import type { ContextHandoff } from "@mp-lb/simplcode-contracts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { SteerRestartPlan, SteerState } from "./steerIntoRunTypes.ts";

/** Emitting the "Provider handoff" turn item a steering restart onto another provider thread shows. */
export const makeEmitHandoffTurnItem = (ctx: OrchestratorContext) => {
  const { idAllocator } = ctx;
  const emitHandoffTurnItem = Effect.fnUntraced(function* (
    { input, now, emitEvent, targetRun }: SteerState,
    { nextRootNodeId, restartProviderThread }: SteerRestartPlan,
    restartHandoff: ContextHandoff,
    steeringOrdinal: number,
  ) {
    const covered = restartHandoff.coveredRunOrdinals;
    const coveredRuns = input.projection.runs.filter(
      (run) => run.ordinal >= covered.from && run.ordinal <= covered.to,
    );
    yield* emitEvent({
      type: "turn-item.updated",
      threadId: input.command.threadId,
      runId: targetRun.id,
      nodeId: nextRootNodeId,
      providerInstanceId: input.modelSelection.instanceId,
      occurredAt: now,
      payload: {
        id: idAllocator.derive.runSignalTurnItem({
          runId: targetRun.id,
          signal: `context-handoff:${restartHandoff.id}`,
        }),
        threadId: input.command.threadId,
        runId: targetRun.id,
        nodeId: nextRootNodeId,
        providerThreadId: restartProviderThread.id,
        providerTurnId: null,
        nativeItemRef: null,
        parentItemId: null,
        ordinal: steeringOrdinal,
        status: "completed",
        title: "Provider handoff",
        startedAt: now,
        completedAt: now,
        updatedAt: now,
        type: "handoff",
        contextHandoffId: restartHandoff.id,
        fromProviderThreadIds: restartHandoff.fromProviderThreadIds,
        toProviderThreadId: restartHandoff.toProviderThreadId,
        fromProviderInstanceIds: Array.from(
          new Set(coveredRuns.map((run) => run.providerInstanceId)),
        ),
        toProviderInstanceId: input.modelSelection.instanceId,
        fromModelSelections: Array.from(
          new Map(
            coveredRuns.map((run) => [
              `${run.modelSelection.instanceId}\0${run.modelSelection.model}`,
              run.modelSelection,
            ]),
          ).values(),
        ),
        toModel: input.modelSelection.model,
        strategy: restartHandoff.strategy,
        summary: restartHandoff.summaryText,
      },
    });
  });
  return { emitHandoffTurnItem };
};
