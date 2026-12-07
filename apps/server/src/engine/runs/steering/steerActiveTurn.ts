import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import { modelSelectionsEqual } from "@mp-lb/simplkode-shared/model";
import type { PendingOrchestrationEffect } from "../../effects/EffectOutbox.ts";
import type { AppendSteeringMessage } from "./appendSteeringMessage.ts";
import type { SteerState } from "./steerIntoRunTypes.ts";

/** Joining the running turn: the steer's message, the picker's selection and a `provider-turn.steer` effect. */
export const makeSteerActiveTurn = (deps: AppendSteeringMessage) => {
  const { appendSteeringMessage } = deps;
  const steerActiveTurn = Effect.fnUntraced(function* (state: SteerState) {
    const {
      input,
      now,
      emitEvent,
      targetRun,
      rootNodeId,
      providerThread,
      providerSessionId,
      providerTurn,
    } = state;
    const instanceChanged =
      input.projection.thread.providerInstanceId !== input.modelSelection.instanceId;
    // Only a user's steer carries the picker's selection; the adapter applies it to the live turn.
    const steerCarriesSelection =
      input.delegatedCompletion === undefined && input.notification === undefined;
    if (
      steerCarriesSelection &&
      (instanceChanged ||
        !modelSelectionsEqual(input.projection.thread.modelSelection, input.modelSelection))
    ) {
      yield* emitEvent({
        type: instanceChanged ? "thread.provider-switched" : "thread.model-selection-updated",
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
    yield* appendSteeringMessage(state, {
      runId: targetRun.id,
      nodeId: rootNodeId,
      providerTurnId: providerTurn.id,
      providerThreadId: providerThread.id,
      providerInstanceId: targetRun.providerInstanceId,
    });
    yield* Ref.update(input.effects, (existing) => [
      ...existing,
      {
        id: `effect:${input.command.commandId}:provider-turn.steer:${providerTurn.id}`,
        commandId: input.command.commandId,
        threadId: input.command.threadId,
        request: {
          type: "provider-turn.steer",
          providerSessionId,
          providerThreadId: providerThread.id,
          providerTurnId: providerTurn.id,
          messageId: input.messageId,
          ...(steerCarriesSelection ? { modelSelection: input.modelSelection } : {}),
          steerFollowUpAfterRunOrdinal: Math.max(
            0,
            ...input.projection.runs.map((run) => run.ordinal),
          ),
        },
      } satisfies PendingOrchestrationEffect,
    ]);
  });
  return { steerActiveTurn };
};
