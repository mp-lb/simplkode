import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { PendingOrchestrationEffect } from "../../effects/EffectOutbox.ts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import type { SteerRestartPlan, SteerState } from "./steerIntoRunTypes.ts";

/** Queuing the `provider-turn.restart` effect that interrupts the running attempt and starts the next one. */
export const queueRestartEffect = Effect.fnUntraced(function* (
  { input, targetRun, providerThread, providerSessionId, providerTurn }: SteerState,
  { restartSessionTransition }: SteerRestartPlan,
) {
  const interruptedAttemptId = targetRun.activeAttemptId;
  if (interruptedAttemptId === null) {
    return yield* new OrchestratorDispatchError({
      commandId: input.command.commandId,
      commandType: input.command.type,
      cause: `Active run ${targetRun.id} has no attempt to interrupt.`,
    });
  }
  yield* Ref.update(input.effects, (existing) => [
    ...existing,
    {
      id: `effect:${input.command.commandId}:provider-turn.restart:${providerTurn.id}`,
      commandId: input.command.commandId,
      threadId: input.command.threadId,
      request: {
        type: "provider-turn.restart",
        providerSessionId,
        providerThreadId: providerThread.id,
        providerTurnId: providerTurn.id,
        interruptedAttemptId,
        runId: targetRun.id,
        ...(restartSessionTransition === null
          ? {}
          : { sessionTransition: restartSessionTransition }),
      },
    } satisfies PendingOrchestrationEffect,
  ]);
});
