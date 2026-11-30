import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { abandonedProviderTurns } from "../turnStartFailures.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { SettleStartFailure } from "./settleStartFailure.ts";
import type { StartingRun } from "./turnStartState.ts";

/**
 * Stops the provider turns earlier runs abandoned and marks them interrupted. Returns the thread's
 * provider turns with those repaired, or undefined when the start stops.
 */
export const makeRecoverAbandonedTurns = (
  ctx: TurnStartContext,
  settleStartFailure: SettleStartFailure,
) => {
  const { eventSink, idAllocator, providerSessions } = ctx;
  return Effect.fnUntraced(function* (starting: StartingRun) {
    const { input, projection, run, attempt, providerThread, providerSessionId } = starting;
    // A run that ended without completing can leave its provider turn projected as
    // running when the agent ignored Stop or an interrupt timed out. Every attempt
    // of such a run owns a possible abandoned turn, including attempts a steering
    // restart superseded, and the session cannot be reused until those turns stop.
    const abandonedTurns = abandonedProviderTurns(projection, run, providerThread.id);
    const abandonedTurn = abandonedTurns.at(-1)?.turn;
    let providerTurns = projection.providerTurns;
    if (abandonedTurn !== undefined) {
      const liveSession = yield* providerSessions.get(providerSessionId);
      if (Option.isSome(liveSession)) {
        // The run already ended without stopping its provider — a failed start, an
        // ignored Stop, or an interrupt that never confirmed. Recover that exact
        // turn before reusing its native conversation.
        const recovered = yield* Effect.result(
          liveSession.value.interruptTurn({
            providerThread,
            providerTurnId: abandonedTurn.id,
            requestRuntimeRestart: true,
          }),
        );
        if (recovered._tag === "Failure") {
          if (input.willRetry === true) return yield* recovered.failure;
          yield* settleStartFailure(starting, {
            signal: "provider-turn-recovery-failure",
            title: "Provider turn recovery failed",
            error: recovered.failure,
          });
          return undefined;
        }
      }
      const completedAt = yield* DateTime.now;
      const repairEvents = yield* Effect.forEach(abandonedTurns, ({ turn, run: abandonedRun }) =>
        Effect.gen(function* () {
          return {
            id: yield* idAllocator.allocate.event({ threadId: projection.thread.id }),
            type: "provider-turn.updated" as const,
            threadId: projection.thread.id,
            runId: abandonedRun.id,
            nodeId: turn.nodeId,
            providerInstanceId: abandonedRun.providerInstanceId,
            occurredAt: completedAt,
            payload: { ...turn, status: "interrupted" as const, completedAt },
          };
        }),
      );
      const repaired = yield* eventSink.writeIfRunCurrent({
        threadId: projection.thread.id,
        runId: run.id,
        activeAttemptId: attempt.id,
        expectedStatus: "starting",
        events: repairEvents,
      });
      if (!repaired.committed) return undefined;
      const repairedTurns = new Map(
        repairEvents.map((event) => [event.payload.id, event.payload]),
      );
      providerTurns = providerTurns.map((turn) => repairedTurns.get(turn.id) ?? turn);
    }
    return providerTurns;
  });
};
