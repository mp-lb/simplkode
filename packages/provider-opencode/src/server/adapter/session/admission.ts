import * as Effect from "effect/Effect";
import type { ActiveOpenCodeTurn, OpenCodeThreadState } from "../sessionState.ts";
import { unwrapData } from "../errors.ts";
import { reconcileOpenCodePromptAdmissionStatus } from "../promptAdmission.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionTurns } from "./turns.ts";

/** Prompt admission: reconciling whether OpenCode took a prompt. */
export const makeOpenCodeSessionAdmission = (
  ctx: OpenCodeSessionConnection & OpenCodeSessionEvents & OpenCodeSessionTurns,
) => {
  const { client, finalizeTurn, scope, sdkCall } = ctx;
  const promptAdmissionIsCurrent = (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    generation: number,
  ) =>
    state.activeTurn === turn &&
    !turn.finalized &&
    !turn.interrupted &&
    turn.admissionPending &&
    turn.admissionGeneration === generation;

  const runPromptAdmissionReconciliation = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    generation: number,
  ) {
    while (promptAdmissionIsCurrent(state, turn, generation)) {
      const statusSequence = turn.admissionStatusSequence;
      const status = yield* reconcileOpenCodePromptAdmissionStatus(
        turn,
        generation,
        sdkCall(
          "session.status",
          { sessionID: state.nativeSessionId, generation },
          (signal) => client.session.status(undefined, { signal }),
        ).pipe(
          Effect.match({
            onFailure: () => "unknown" as const,
            onSuccess: (response) => {
              const statuses = unwrapData("session.status", response);
              const sessionStatus = statuses[state.nativeSessionId];
              return sessionStatus === undefined || sessionStatus.type === "idle"
                ? ("idle" as const)
                : ("busy" as const);
            },
          }),
        ),
      );
      if (
        state.activeTurn !== turn ||
        status === "stale" ||
        turn.finalized ||
        turn.interrupted ||
        turn.admissionGeneration !== generation
      ) {
        return;
      }
      if (turn.admissionStatusSequence !== statusSequence) {
        turn.admissionPending = true;
        continue;
      }
      if (status === "idle") {
        yield* finalizeTurn(state, turn, "completed");
        return;
      }
      if (status === "busy") return;
      yield* Effect.sleep("250 millis");
    }
  });

  const reconcilePromptAdmission = Effect.fnUntraced(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
  ) {
    const generation = turn.admissionGeneration;
    if (
      !promptAdmissionIsCurrent(state, turn, generation) ||
      turn.admissionReconciliationGeneration === generation
    ) {
      return;
    }
    turn.admissionReconciliationGeneration = generation;
    yield* runPromptAdmissionReconciliation(state, turn, generation).pipe(
      Effect.ensuring(
        Effect.sync(() => {
          if (turn.admissionReconciliationGeneration === generation) {
            turn.admissionReconciliationGeneration = null;
          }
        }),
      ),
      Effect.forkIn(scope),
    );
  });
  return { promptAdmissionIsCurrent, runPromptAdmissionReconciliation, reconcilePromptAdmission };
};

export type OpenCodeSessionAdmission = ReturnType<typeof makeOpenCodeSessionAdmission>;
