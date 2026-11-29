import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type {
  CheckpointScope,
  ModelSelection,
  ProviderSession,
  ProviderSessionId,
  ProviderThread,
  ThreadProjection,
  TurnItem,
} from "@mp-lb/simplcode-contracts";
import type * as DateTime from "effect/DateTime";
import { notificationTurnItem } from "@mp-lb/simplcode-provider-core/server/notification";
import { FRESH_CONTEXT_DETACH_REASON } from "../../providerSessions/providerThreadSelection.ts";
import type { PendingOrchestrationEffect } from "../../effects/EffectOutbox.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { DispatchRefs, NewRunRecords } from "./types.ts";

/**
 * Emits a run that starts on the thread's provider, detaches the sessions a fresh context
 * replaces, and queues the provider turn's start.
 */
export const makeStartedRunEvents = (ctx: OrchestratorContext) => {
  const { emit, notificationTasks } = ctx;

  const emitStartedRun = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly records: NewRunRecords & { readonly turnItem: TurnItem };
    readonly modelSelection: ModelSelection;
    readonly driver: ProviderThread["driver"];
    readonly providerThread: ProviderThread;
    readonly providerSessionId: ProviderSessionId;
    readonly checkpointScope: CheckpointScope;
    readonly sessionsToDetach: ReadonlyArray<ProviderSession>;
    readonly now: DateTime.Utc;
  }) {
    const {
      refs: { command, events, effects },
      projection,
      records: { run, attempt, rootNode, message, turnItem },
      modelSelection,
      providerThread,
      providerSessionId,
      checkpointScope,
      sessionsToDetach,
      now,
    } = input;
    const runId = run.id;
    const rootNodeId = rootNode.id;
    const emitEvent = emit(events, command);
    yield* emitEvent({
      type: "provider-thread.updated",
      threadId: command.threadId,
      driver: input.driver,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: providerThread,
    });
    yield* emitEvent({
      type: "run.created",
      threadId: command.threadId,
      runId,
      nodeId: rootNodeId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: run,
    });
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
    yield* emitEvent({
      type: "turn-item.updated",
      threadId: command.threadId,
      runId,
      nodeId: rootNodeId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: notificationTurnItem(
        turnItem,
        message,
        yield* notificationTasks(command.threadId, message, projection.subagents),
      ),
    });
    for (const session of sessionsToDetach) {
      if (session.id === providerSessionId) continue;
      yield* emitEvent({
        type: "provider-session.detached",
        threadId: command.threadId,
        driver: session.driver,
        providerInstanceId: session.providerInstanceId,
        occurredAt: now,
        payload: {
          providerSessionId: session.id,
          detachedAt: now,
          reason: FRESH_CONTEXT_DETACH_REASON,
        },
      });
      yield* Ref.update(effects, (existing) => [
        ...existing,
        {
          id: `effect:${command.commandId}:provider-session.detach:${session.id}`,
          commandId: command.commandId,
          threadId: command.threadId,
          request: {
            type: "provider-session.detach",
            providerSessionId: session.id,
            detail: FRESH_CONTEXT_DETACH_REASON,
          },
        } satisfies PendingOrchestrationEffect,
      ]);
    }
    const pendingEffect = {
      id: `effect:${command.commandId}:provider-turn.start:${runId}`,
      commandId: command.commandId,
      threadId: command.threadId,
      request: { type: "provider-turn.start", runId },
    } satisfies PendingOrchestrationEffect;
    yield* Ref.update(effects, (existing) => [...existing, pendingEffect]);
  });

  return { emitStartedRun };
};

export type StartedRunEvents = ReturnType<typeof makeStartedRunEvents>;
