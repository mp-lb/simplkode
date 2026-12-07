import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type {
  CheckpointScope,
  ContextHandoff,
  ModelSelection,
  ProviderSession,
  ProviderThread,
  ThreadProjection,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import type * as DateTime from "effect/DateTime";
import { notificationTurnItem } from "@mp-lb/simplkode-provider-core/server/notification";
import type { PendingOrchestrationEffect } from "../../effects/EffectOutbox.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { ProviderSwitch } from "./immediateStart.ts";
import type { DispatchRefs, NewRunRecords } from "./types.ts";

/**
 * Emits a run that starts on another provider with its handoff, detaches the previous
 * provider's sessions, and queues the provider turn's start.
 */
export const makeSwitchedRunEvents = (ctx: OrchestratorContext) => {
  const { emit, notificationTasks } = ctx;

  const emitSwitchedRun = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly records: NewRunRecords & {
      readonly turnItem: TurnItem;
      readonly handoffTurnItem: TurnItem | null;
    };
    readonly modelSelection: ModelSelection;
    readonly providerThread: ProviderThread;
    readonly providerSwitchHandoff: ContextHandoff | null;
    readonly checkpointScope: CheckpointScope;
    readonly providerSwitch: ProviderSwitch;
    readonly sessionsToDetach: ReadonlyArray<ProviderSession>;
    readonly now: DateTime.Utc;
  }) {
    const {
      refs: { command, events, effects },
      projection,
      records: { run, attempt, rootNode, message, turnItem, handoffTurnItem },
      modelSelection,
      providerThread,
      providerSwitchHandoff,
      checkpointScope,
      sessionsToDetach,
      now,
    } = input;
    const { from: activeProviderThread, canResumeAcrossInstances } = input.providerSwitch;
    const runId = run.id;
    const rootNodeId = rootNode.id;
    const emitEvent = emit(events, command);
    yield* emitEvent({
      type: "provider-thread.updated",
      threadId: command.threadId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: providerThread,
    });
    if (providerSwitchHandoff !== null) {
      yield* emitEvent({
        type: "context-handoff.updated",
        threadId: command.threadId,
        runId,
        providerInstanceId: modelSelection.instanceId,
        occurredAt: now,
        payload: providerSwitchHandoff,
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
    yield* emitEvent({
      type: "checkpoint-scope.created",
      threadId: command.threadId,
      runId,
      nodeId: rootNodeId,
      providerInstanceId: modelSelection.instanceId,
      occurredAt: now,
      payload: checkpointScope,
    });
    if (handoffTurnItem !== null) {
      yield* emitEvent({
        type: "turn-item.updated",
        threadId: command.threadId,
        runId,
        nodeId: rootNodeId,
        providerInstanceId: modelSelection.instanceId,
        occurredAt: now,
        payload: handoffTurnItem,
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
    const detachDetail = canResumeAcrossInstances
      ? "Provider account changed; continuing the native thread."
      : "Provider or model selection changed.";
    for (const session of sessionsToDetach) {
      yield* emitEvent({
        type: "provider-session.detached",
        threadId: command.threadId,
        driver: session.driver,
        providerInstanceId: session.providerInstanceId,
        occurredAt: now,
        payload: {
          providerSessionId: session.id,
          detachedAt: now,
          reason: detachDetail,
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
            detail: detachDetail,
            ...(canResumeAcrossInstances && activeProviderThread.providerSessionId === session.id
              ? { handoffProviderThread: activeProviderThread, handoffRunId: runId }
              : {}),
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

  return { emitSwitchedRun };
};

export type SwitchedRunEvents = ReturnType<typeof makeSwitchedRunEvents>;
