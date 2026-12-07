import type { DomainEvent } from "@mp-lb/simplkode-contracts";
import type { QueuedExecution } from "./prepareQueuedExecution.ts";
import type { QueuedProviderPlan, QueuedRunStartTarget } from "./queuedRunStartTypes.ts";

/**
 * The events that move a queued run's root node and attempt to a new checkpoint scope or
 * provider thread; none when both stay as queued.
 */
export function executionIdentityEvents(
  {
    threadId,
    queuedRun,
    rootNodeId,
    rootNode,
    attempt,
    storedProviderThread,
    now,
  }: QueuedRunStartTarget,
  { queuedProviderThread }: QueuedProviderPlan,
  { reusableCheckpointScope, checkpointScope }: QueuedExecution,
): ReadonlyArray<Omit<DomainEvent, "id">> {
  const executionIdentityEvents: ReadonlyArray<Omit<DomainEvent, "id">> =
    reusableCheckpointScope === undefined ||
    storedProviderThread.id !== queuedProviderThread.id ||
    attempt.providerInstanceId !== queuedRun.providerInstanceId
      ? [
          {
            type: "checkpoint-scope.created",
            threadId,
            runId: queuedRun.id,
            nodeId: rootNodeId,
            providerInstanceId: queuedRun.providerInstanceId,
            occurredAt: now,
            payload: { ...checkpointScope, providerThreadId: queuedProviderThread.id },
          },
          {
            type: "node.updated",
            threadId,
            runId: queuedRun.id,
            nodeId: rootNodeId,
            providerInstanceId: queuedRun.providerInstanceId,
            occurredAt: now,
            payload: {
              ...rootNode,
              providerThreadId: queuedProviderThread.id,
              checkpointScopeId: checkpointScope.id,
            },
          },
          {
            type: "run-attempt.updated",
            threadId,
            runId: queuedRun.id,
            nodeId: rootNodeId,
            providerInstanceId: queuedRun.providerInstanceId,
            occurredAt: now,
            payload: {
              ...attempt,
              providerInstanceId: queuedRun.providerInstanceId,
              providerThreadId: queuedProviderThread.id,
            },
          },
        ]
      : [];
  return executionIdentityEvents;
}
