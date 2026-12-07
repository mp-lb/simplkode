import * as Effect from "effect/Effect";
import type {
  CheckpointScope,
  ModelSelection,
  ProviderThread,
  Run,
  ThreadProjection,
} from "@mp-lb/simplkode-contracts";
import type * as DateTime from "effect/DateTime";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { DispatchRefs, NewRunRecords } from "./types.ts";

/** Emits a queued run's records, moving later queued runs back behind a steer follow-up. */
export const makeQueuedRunEvents = (ctx: OrchestratorContext) => {
  const { emit } = ctx;

  const emitQueuedRun = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly records: NewRunRecords;
    readonly modelSelection: ModelSelection;
    readonly targetProviderThread: ProviderThread | undefined;
    readonly queuedProviderThread: ProviderThread;
    readonly checkpointScope: CheckpointScope;
    readonly steerFollowUpQueuePosition: number | undefined;
    readonly heldRunsToRelease: ReadonlyArray<Run>;
    readonly now: DateTime.Utc;
  }) {
    const {
      refs: { command, events },
      projection,
      records: { run, attempt, rootNode, message },
      modelSelection,
      targetProviderThread,
      queuedProviderThread,
      checkpointScope,
      steerFollowUpQueuePosition,
      heldRunsToRelease,
      now,
    } = input;
    const runId = run.id;
    const rootNodeId = rootNode.id;
    const emitEvent = emit(events, command);
    if (targetProviderThread === undefined) {
      yield* emitEvent({
        type: "provider-thread.updated",
        threadId: command.threadId,
        providerInstanceId: modelSelection.instanceId,
        occurredAt: now,
        payload: queuedProviderThread,
      });
    }
    yield* emitEvent({
      type: "run.created",
      threadId: command.threadId,
      runId,
      nodeId: rootNodeId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: run,
    });
    if (steerFollowUpQueuePosition !== undefined) {
      for (const queued of projection.runs) {
        if (
          queued.status !== "queued" ||
          (queued.queuePosition ?? queued.ordinal) < steerFollowUpQueuePosition
        )
          continue;
        yield* emitEvent({
          type: "run.updated",
          threadId: command.threadId,
          runId: queued.id,
          providerInstanceId: queued.providerInstanceId,
          occurredAt: now,
          payload: {
            ...queued,
            ...(heldRunsToRelease.includes(queued) ? { queueHeld: false } : {}),
            queuePosition: (queued.queuePosition ?? queued.ordinal) + 1,
          },
        });
      }
    }
    yield* emitEvent({
      type: "run-attempt.created",
      threadId: command.threadId,
      runId,
      nodeId: rootNodeId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: attempt,
    });
    yield* emitEvent({
      type: "node.updated",
      threadId: command.threadId,
      runId,
      nodeId: rootNodeId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: rootNode,
    });
    if (checkpointScope !== null) {
      yield* emitEvent({
        type: "checkpoint-scope.created",
        threadId: command.threadId,
        runId,
        nodeId: rootNodeId,
        providerInstanceId: modelSelection.instanceId,
        occurredAt: now,
        payload: checkpointScope,
      });
    }
    yield* emitEvent({
      type: "message.updated",
      threadId: command.threadId,
      runId,
      nodeId: rootNodeId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: message,
    });
    const existingItem = projection.turnItems.find(
      (item) => item.type === "user_message" && item.messageId === command.messageId,
    );
    if (existingItem?.type === "user_message") {
      yield* emitEvent({
        type: "turn-item.updated",
        threadId: command.threadId,
        runId,
        nodeId: rootNodeId,
        providerInstanceId: modelSelection.instanceId,
        occurredAt: now,
        payload: {
          ...existingItem,
          runId,
          nodeId: rootNodeId,
          providerThreadId: queuedProviderThread.id,
          providerTurnId: null,
          inputIntent: "queued_turn",
          status: "pending",
          startedAt: null,
          completedAt: null,
          updatedAt: now,
        },
      });
    }
  });

  return { emitQueuedRun };
};

export type QueuedRunEvents = ReturnType<typeof makeQueuedRunEvents>;
