import * as Effect from "effect/Effect";
import type { SteerRestartRecords } from "./buildRestartRecords.ts";
import type { SteerRestartPlan, SteerState } from "./steerIntoRunTypes.ts";

/**
 * Emitting a steering restart: supersedes the current attempt and interrupts its root node,
 * records a selection or provider thread change and the handoff, then the restarted run, its
 * next attempt, root node and checkpoint scope.
 */
export const emitRestartEvents = Effect.fnUntraced(function* (
  {
    input,
    now,
    emitEvent,
    targetRun,
    rootNodeId,
    selectionChanged,
    providerInstanceChanged,
  }: SteerState,
  {
    currentAttempt,
    currentRootNode,
    nextRootNodeId,
    restartProviderThread,
    restartHandoff,
    requiresProviderThreadHandoff,
    requiresProviderSessionRestart,
  }: SteerRestartPlan,
  { checkpointScope, restartedRun, nextAttempt, nextRootNode }: SteerRestartRecords,
) {
  if (currentAttempt !== undefined) {
    yield* emitEvent({
      type: "run-attempt.updated",
      threadId: input.command.threadId,
      runId: targetRun.id,
      nodeId: rootNodeId,
      providerInstanceId: targetRun.providerInstanceId,
      occurredAt: now,
      payload: { ...currentAttempt, status: "superseded", completedAt: now },
    });
  }
  if (currentRootNode !== undefined) {
    yield* emitEvent({
      type: "node.updated",
      threadId: input.command.threadId,
      runId: targetRun.id,
      nodeId: rootNodeId,
      providerInstanceId: targetRun.providerInstanceId,
      occurredAt: now,
      payload: { ...currentRootNode, status: "interrupted", completedAt: now },
    });
  }
  if (selectionChanged) {
    yield* emitEvent({
      type: providerInstanceChanged
        ? "thread.provider-switched"
        : "thread.model-selection-updated",
      threadId: input.command.threadId,
      providerInstanceId: input.modelSelection.instanceId,
      occurredAt: now,
      payload: {
        ...input.projection.thread,
        providerInstanceId: input.modelSelection.instanceId,
        modelSelection: input.modelSelection,
        updatedAt: now,
      },
    });
  }
  if (requiresProviderThreadHandoff || requiresProviderSessionRestart) {
    yield* emitEvent({
      type: "provider-thread.updated",
      threadId: input.command.threadId,
      driver: restartProviderThread.driver,
      providerInstanceId: input.modelSelection.instanceId,
      occurredAt: now,
      payload: restartProviderThread,
    });
  }
  if (restartHandoff !== null) {
    yield* emitEvent({
      type: "context-handoff.updated",
      threadId: input.command.threadId,
      runId: targetRun.id,
      providerInstanceId: input.modelSelection.instanceId,
      occurredAt: now,
      payload: restartHandoff,
    });
  }
  yield* emitEvent({
    type: "run.updated",
    threadId: input.command.threadId,
    runId: targetRun.id,
    nodeId: nextRootNodeId,
    providerInstanceId: input.modelSelection.instanceId,
    occurredAt: now,
    payload: restartedRun,
  });
  yield* emitEvent({
    type: "run-attempt.created",
    threadId: input.command.threadId,
    runId: targetRun.id,
    nodeId: nextRootNodeId,
    providerInstanceId: input.modelSelection.instanceId,
    occurredAt: now,
    payload: nextAttempt,
  });
  yield* emitEvent({
    type: "node.updated",
    threadId: input.command.threadId,
    runId: targetRun.id,
    nodeId: nextRootNodeId,
    providerInstanceId: input.modelSelection.instanceId,
    occurredAt: now,
    payload: nextRootNode,
  });
  yield* emitEvent({
    type: "checkpoint-scope.created",
    threadId: input.command.threadId,
    runId: targetRun.id,
    nodeId: nextRootNodeId,
    providerInstanceId: input.modelSelection.instanceId,
    occurredAt: now,
    payload: checkpointScope,
  });
});
