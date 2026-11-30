import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { CUT_TURN_SETTLED, unsettledStoppedProviderTurn } from "../turnStartFailures.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { OpenedSession, StartingRun, TurnStartProjection } from "./turnStartState.ts";

/**
 * Settles a provider turn a restart cut off whose request the native session never kept, so the
 * start runs again on the settled state. Returns `done` with the start's result when it stops.
 */
export const makeSettleCutTurn = (ctx: TurnStartContext) => {
  const { eventSink, idAllocator } = ctx;
  return Effect.fnUntraced(function* (
    starting: StartingRun & OpenedSession,
    providerTurns: TurnStartProjection["providerTurns"],
  ) {
    const { projection, run, attempt, providerThread, session } = starting;
    const cutTurn = unsettledStoppedProviderTurn(
      { runs: projection.runs, providerTurns },
      run,
      providerThread,
    );
    if (
      cutTurn !== undefined &&
      session.nativeTurnKept !== undefined &&
      !(yield* (
        session
          .nativeTurnKept({ providerThread, nativeTurnId: cutTurn.nativeTurnId })
          // As when the turn ends: an unknown answer resends the request rather than losing it.
          .pipe(Effect.orElseSucceed(() => false))
      ))
    ) {
      // Settle it as a Stop would: mark the request dropped and take back its inline context, so
      // this turn resends both. Starting again reads the settled state.
      const occurredAt = yield* DateTime.now;
      const allocateEventId = () =>
        idAllocator.allocate.event({ threadId: projection.thread.id });
      // Its attempt starts before it delivers anything, so later inline deliveries are its own,
      // including handoffs carried from an earlier run that they still target.
      const cutStartedAt =
        projection.attempts.find((candidate) => candidate.id === cutTurn.run.activeAttemptId)
          ?.startedAt ?? cutTurn.run.startedAt;
      const settled = yield* eventSink.writeIfRunCurrent({
        threadId: projection.thread.id,
        runId: run.id,
        activeAttemptId: attempt.id,
        expectedStatus: "starting",
        events: [
          {
            id: yield* allocateEventId(),
            type: "provider-turn.updated" as const,
            threadId: projection.thread.id,
            runId: cutTurn.run.id,
            nodeId: cutTurn.turn.nodeId,
            providerInstanceId: cutTurn.run.providerInstanceId,
            occurredAt,
            payload: { ...cutTurn.turn, promptDropped: true as const },
          },
          ...(yield* Effect.forEach(
            projection.contextHandoffs.filter(
              (handoff) =>
                handoff.delivery?.status === "inline" &&
                handoff.delivery.nativeThreadId === providerThread.nativeThreadRef?.nativeId &&
                (handoff.targetRunId === cutTurn.run.id ||
                  (cutStartedAt !== null &&
                    DateTime.isGreaterThanOrEqualTo(handoff.updatedAt, cutStartedAt))),
            ),
            ({ delivery: _delivery, ...handoff }) =>
              Effect.map(allocateEventId(), (id) => ({
                id,
                type: "context-handoff.updated" as const,
                threadId: projection.thread.id,
                runId: cutTurn.run.id,
                providerInstanceId: cutTurn.run.providerInstanceId,
                occurredAt,
                payload: { ...handoff, updatedAt: occurredAt },
              })),
          )),
        ],
      });
      if (!settled.committed) return { type: "done", value: undefined } as const;
      return { type: "done", value: CUT_TURN_SETTLED } as const;
    }
    return { type: "continue" } as const;
  });
};
