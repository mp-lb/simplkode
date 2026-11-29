import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { makeFinalRunEvents } from "../finalRunEvents.ts";
import type { RunExecutionContext } from "../runExecutionContext.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { FailedTerminalEventBuilder } from "./failedTerminalEvent.ts";
import { RunExecutionStartError } from "./RunExecutionStartError.ts";

/**
 * Reads how the run streams responses, or `null` when it must not start: the run no longer owns
 * its turn, or preparing it failed and the run was failed.
 */
export const makePrepareRootRun = (
  ctx: RunExecutionContext,
  finalRunEvents: ReturnType<typeof makeFinalRunEvents>,
) => {
  const { serverSettings } = ctx;
  const { writeFinalRunEvents } = finalRunEvents;
  const prepareRootRun = Effect.fnUntraced(function* (
    input: RunExecutionServiceStartRootRunInput,
    makeFailedTerminalEvent: FailedTerminalEventBuilder,
  ) {
    return yield* Effect.gen(function* () {
      const responseStreamingMode = yield* serverSettings.getSettings.pipe(
        Effect.map(
          (settings) => settings.responseStreamingMode,
        ),
      );
      if (
        input.shouldStartProviderTurn !== undefined &&
        !(yield* input.shouldStartProviderTurn())
      ) {
        return null;
      }
      return responseStreamingMode;
    }).pipe(
      Effect.catchCause((cause) =>
        Effect.gen(function* () {
          if (Cause.hasInterruptsOnly(cause)) {
            return yield* Effect.failCause(cause);
          }
          yield* Effect.logError("engine run preparation failed", {
            runId: input.run.id,
            cause,
          });
          yield* writeFinalRunEvents({
            run: input.run,
            rootNode: input.rootNode,
            checkpointScope: input.checkpointScope,
            providerThread: input.providerThread,
            attempt: input.attempt,
            terminal: makeFailedTerminalEvent(
              makeProviderFailure({
                cause: Cause.squash(cause),
                message: "Run preparation failed.",
                class: "unknown",
              }),
              input.providerTurnOrdinal * 100 + 1,
            ),
            failureItemPersisted: false,
            writeIfRunCurrent: {
              activeAttemptId: input.attemptId,
              expectedStatus: "running",
            },
          });
          return null;
        }),
      ),
      Effect.mapError(
        (cause) =>
          new RunExecutionStartError({
            commandId: input.commandId,
            runId: input.run.id,
            cause,
          }),
      ),
    );
  });
  return { prepareRootRun };
};
