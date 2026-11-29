import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { ProjectionStoreError } from "../../storage/projections/ProjectionStore.ts";
import type { makeFinalRunEvents } from "../finalRunEvents.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import { providerTurnStart } from "./providerTurnStart.ts";
import type { RootRunState } from "./RootRunState.ts";
import { RunExecutionStartError } from "./RunExecutionStartError.ts";

/**
 * Starts the run's provider turn. A failed start (or ownership read) stops ingestion and fails
 * the run.
 */
export const makeStartRootProviderTurn = (
  finalRunEvents: ReturnType<typeof makeFinalRunEvents>,
) => {
  const { writeFinalRunEvents } = finalRunEvents;
  const startRootProviderTurn = Effect.fnUntraced(function* (
    input: RunExecutionServiceStartRootRunInput,
    state: RootRunState,
    shouldStart: Exit.Exit<boolean, ProjectionStoreError>,
    providerEventFiber: Fiber.Fiber<void, unknown>,
  ) {
    const {
      latestProviderThread,
      latestTurnItemOrdinal,
      makeFailedTerminalEvent,
      openRunOwnedSubagents,
    } = state;
    const startTurn = providerTurnStart(input);
    yield* Effect.andThen(shouldStart, startTurn).pipe(
      Effect.catchCause((cause) =>
        Effect.logError("engine provider turn start failed", {
          runId: input.run.id,
          cause,
        }).pipe(
          Effect.andThen(Fiber.interrupt(providerEventFiber)),
          Effect.andThen(Ref.get(latestProviderThread)),
          Effect.flatMap((providerThread) =>
            Ref.get(latestTurnItemOrdinal).pipe(
              Effect.flatMap((latestItemOrdinal) =>
                Ref.get(openRunOwnedSubagents).pipe(
                  Effect.flatMap((openSubagents) =>
                    writeFinalRunEvents({
                      run: input.run,
                      rootNode: input.rootNode,
                      checkpointScope: input.checkpointScope,
                      providerThread,
                      attempt: input.attempt,
                      writeIfRunCurrent: {
                        activeAttemptId: input.attempt.id,
                        expectedStatus: "running",
                      },
                      openRunOwnedSubagents: openSubagents,
                      terminal: makeFailedTerminalEvent(
                        makeProviderFailure({
                          cause: Cause.squash(cause),
                          class: Exit.isFailure(shouldStart) ? "unknown" : "provider_error",
                        }),
                        latestItemOrdinal + 1,
                      ),
                      failureItemPersisted: false,
                    }),
                  ),
                ),
              ),
            ),
          ),
          Effect.mapError(
            (writeCause) =>
              new RunExecutionStartError({
                commandId: input.commandId,
                runId: input.run.id,
                cause: { start: cause, write: writeCause },
              }),
          ),
        ),
      ),
    );
  });
  return { startRootProviderTurn };
};
