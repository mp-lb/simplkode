import * as Effect from "effect/Effect";
import type {
  DomainEvent,
  ProviderThread,
  Run,
  ThreadProjection,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import { notificationTurnItem } from "@mp-lb/simplkode-provider-core/server/notification";
import { FRESH_CONTEXT_DETACH_REASON } from "../../providerSessions/providerThreadSelection.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type {
  QueuedHandoffPlan,
  QueuedProviderPlan,
  QueuedRunStartTarget,
} from "./queuedRunStartTypes.ts";

/**
 * Writing a queued run's start in one batch: the selection change, the handoff, detached
 * sessions, the run's execution identity, provider thread, user item and starting run, with
 * the session detach and `provider-turn.start` effects.
 */
export const makeWriteQueuedRunStart = (ctx: OrchestratorContext) => {
  const { idAllocator, notificationTasks, writeSystemEvents } = ctx;
  const writeQueuedRunStart = Effect.fnUntraced(function* (
    {
      threadId,
      projection,
      queuedRun,
      queuedMessage,
      commandId,
      rootNodeId,
      now,
    }: QueuedRunStartTarget,
    { freshContext, activeProviderThread, selectionChanged }: QueuedProviderPlan,
    { canResumeAcrossInstances, handoff }: QueuedHandoffPlan,
    records: {
      readonly sessionsToDetach: ReadonlyArray<ThreadProjection["providerSessions"][number]>;
      readonly providerThread: ProviderThread;
      readonly startingRun: Run;
      readonly userTurnItem: TurnItem;
      readonly handoffTurnItem: TurnItem | null;
      readonly executionIdentityEvents: ReadonlyArray<Omit<DomainEvent, "id">>;
    },
  ) {
    const {
      sessionsToDetach,
      providerThread,
      startingRun,
      userTurnItem,
      handoffTurnItem,
      executionIdentityEvents,
    } = records;
    const detachReason = freshContext
      ? FRESH_CONTEXT_DETACH_REASON
      : "Provider or model selection changed.";
    yield* writeSystemEvents(
      [
        ...(selectionChanged
          ? [
              {
                type:
                  queuedRun.providerInstanceId === projection.thread.providerInstanceId
                    ? ("thread.model-selection-updated" as const)
                    : ("thread.provider-switched" as const),
                threadId,
                providerInstanceId: queuedRun.providerInstanceId,
                occurredAt: now,
                payload: {
                  ...projection.thread,
                  providerInstanceId: queuedRun.providerInstanceId,
                  modelSelection: queuedRun.modelSelection,
                  updatedAt: now,
                },
              },
            ]
          : []),
        ...(handoff === null
          ? []
          : [
              {
                type: "context-handoff.updated" as const,
                threadId,
                runId: queuedRun.id,
                providerInstanceId: queuedRun.providerInstanceId,
                occurredAt: now,
                payload: handoff,
              },
            ]),
        ...(handoffTurnItem === null
          ? []
          : [
              {
                type: "turn-item.updated" as const,
                threadId,
                runId: queuedRun.id,
                nodeId: rootNodeId,
                providerInstanceId: queuedRun.providerInstanceId,
                occurredAt: now,
                payload: handoffTurnItem,
              },
            ]),
        ...sessionsToDetach.map((session) => ({
          type: "provider-session.detached" as const,
          threadId,
          driver: session.driver,
          providerInstanceId: session.providerInstanceId,
          occurredAt: now,
          payload: {
            providerSessionId: session.id,
            detachedAt: now,
            reason: detachReason,
          },
        })),
        ...executionIdentityEvents,
        {
          type: "provider-thread.updated",
          threadId,
          providerInstanceId: queuedRun.providerInstanceId,
          occurredAt: now,
          payload: providerThread,
        },
        {
          type: "turn-item.updated",
          threadId,
          runId: queuedRun.id,
          nodeId: rootNodeId,
          providerInstanceId: queuedRun.providerInstanceId,
          occurredAt: now,
          payload: notificationTurnItem(
            userTurnItem,
            queuedMessage,
            yield* notificationTasks(threadId, queuedMessage, projection.subagents),
          ),
        },
        {
          type: "run.updated",
          threadId,
          runId: queuedRun.id,
          nodeId: rootNodeId,
          providerInstanceId: queuedRun.providerInstanceId,
          occurredAt: now,
          payload: startingRun,
        },
      ],
      [
        ...sessionsToDetach.map((session) => ({
          id: `effect:${commandId}:provider-session.detach:${session.id}`,
          commandId,
          threadId,
          request: {
            type: "provider-session.detach" as const,
            providerSessionId: session.id,
            detail: detachReason,
            // Resuming across instances implies an active provider thread.
            ...(canResumeAcrossInstances && activeProviderThread?.providerSessionId === session.id
              ? { handoffProviderThread: activeProviderThread, handoffRunId: queuedRun.id }
              : {}),
          },
        })),
        {
          // A restart can return this run to the queue after its previous start effect was cancelled.
          id: `effect:${commandId}:provider-turn.start:${queuedRun.id}:${yield* idAllocator.allocate.event({ threadId, commandId })}`,
          commandId,
          threadId,
          request: { type: "provider-turn.start", runId: queuedRun.id },
        },
      ],
    );
  });
  return { writeQueuedRunStart };
};
