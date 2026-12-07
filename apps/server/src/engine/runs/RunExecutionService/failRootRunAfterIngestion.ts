import * as Cause from "effect/Cause";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import {
  knownProviderFailureMessage,
  makeProviderFailure,
} from "@mp-lb/simplkode-provider-core/server/failure";
import { userFacingDatabaseErrorMessage } from "../../commands/UserFacingErrors.ts";
import type { makeFinalRunEvents } from "../finalRunEvents.ts";
import type { RunExecutionContext } from "../runExecutionContext.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { makeEndWorkLostAfterRootRun } from "./endWorkLostAfterRootRun.ts";
import { interruptAbandonedRootTurn } from "./interruptAbandonedRootTurn.ts";
import { loadTrackedWork } from "./loadTrackedWork.ts";
import type { RootRunState } from "./RootRunState.ts";
import { RunExecutionIngestError } from "./RunExecutionIngestError.ts";

const isProviderEventStreamError = Schema.is(ProviderAdapter.ProviderAdapterEventStreamError);

const isRunExecutionIngestError = Schema.is(RunExecutionIngestError);

/**
 * Fails the run after its provider event ingestion failed: interrupts the abandoned root turn,
 * ends work lost with the provider runtime, and retries the failed run's final events until
 * they are written.
 */
export const makeFailRootRunAfterIngestion = (
  ctx: RunExecutionContext,
  finalRunEvents: ReturnType<typeof makeFinalRunEvents>,
  endWorkLost: ReturnType<typeof makeEndWorkLostAfterRootRun>,
) => {
  const { scope } = ctx;
  const { writeFinalRunEvents } = finalRunEvents;
  const { endWorkLostAfterRootRun } = endWorkLost;
  const failRootRunAfterIngestion = Effect.fnUntraced(function* (
    input: RunExecutionServiceStartRootRunInput,
    state: RootRunState,
    cause: Cause.Cause<unknown>,
  ) {
    const {
      eventRouting,
      latestProviderThread,
      latestRootProviderTurn,
      latestTurnItemOrdinal,
      makeFailedTerminalEvent,
      openRootToolCalls,
      openRunOwnedSubagents,
      rootRunFinalized,
      terminalEvent,
    } = state;
    const loadLostRootToolCalls = loadTrackedWork(input, state, [input.run.threadId]).pipe(
      Effect.map(({ turnItems }) =>
        [...turnItems.values()].filter((item) => openRootToolCalls.has(item.id)),
      ),
    );
    const completedAt = yield* DateTime.now;
    const routing = yield* Ref.get(eventRouting);
    const rootProviderTurn = yield* Ref.get(latestRootProviderTurn);
    const squashed = Cause.squash(cause);
    yield* Effect.logWarning("engine provider event ingestion failed", {
      runId: input.run.id,
      cause,
    });
    // An adapter fails its stream when its runtime is gone. A failed write, or a session the engine
    // released or saw end, leaves work that can still report or that the releaser settles.
    const runtimeLost =
      isRunExecutionIngestError(squashed) &&
      isProviderEventStreamError(squashed.cause) &&
      squashed.cause.raisedByEngine !== true;
    if (yield* Ref.get(rootRunFinalized)) {
      if (runtimeLost) yield* endWorkLostAfterRootRun(input, state, completedAt);
      return;
    }
    const providerThread = yield* Ref.get(latestProviderThread);
    // Stop background work too; the failed consumer cannot persist terminal events.
    const abandonedProviderTurn =
      routing.rootProviderTurnId !== null && !routing.rootTurnEnded
        ? yield* interruptAbandonedRootTurn(input, {
            providerThread,
            rootProviderTurnId: routing.rootProviderTurnId,
            rootProviderTurn,
            completedAt,
          })
        : null;
    const latestItemOrdinal = yield* Ref.get(latestTurnItemOrdinal);
    const openSubagents = yield* Ref.get(openRunOwnedSubagents);
    const droppedPrompt =
      (yield* Ref.get(terminalEvent))?.promptDropped === true ||
      rootProviderTurn?.promptDropped === true;
    const recoveredHandoffs =
      droppedPrompt && input.loadDroppedInlineHandoffs !== undefined
        ? yield* input.loadDroppedInlineHandoffs()
        : undefined;
    const lostToolCalls = runtimeLost
      ? yield* loadLostRootToolCalls.pipe(
          Effect.catchCauseIf(
            (loadCause) => !Cause.hasInterruptsOnly(loadCause),
            (loadCause) =>
              Effect.logWarning(
                "engine failed to read tool calls lost with the provider runtime",
                { runId: input.run.id, cause: loadCause },
              ).pipe(Effect.as([])),
          ),
        )
      : [];
    let nextRetryWarningAt = completedAt;
    yield* writeFinalRunEvents({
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
      ...(abandonedProviderTurn === null ? {} : { abandonedProviderTurn }),
      ...(recoveredHandoffs === undefined
        ? {}
        : { restoredHandoffs: recoveredHandoffs }),
      lostToolCalls,
      completedAt,
      terminal: {
        ...makeFailedTerminalEvent(
          makeProviderFailure({
            cause: squashed,
            message:
              knownProviderFailureMessage(squashed) ??
              userFacingDatabaseErrorMessage(squashed),
            class: "unknown",
          }),
          latestItemOrdinal + 1,
        ),
        ...(droppedPrompt ? { promptDropped: true as const } : {}),
      },
      failureItemPersisted: false,
    }).pipe(
      // Storage failures can be defects; retry both failure channels.
      Effect.catchCause((writeCause) =>
        Effect.gen(function* () {
          if (Cause.hasInterruptsOnly(writeCause)) {
            return yield* Effect.failCause(writeCause);
          }
          const now = yield* DateTime.now;
          if (DateTime.isGreaterThanOrEqualTo(now, nextRetryWarningAt)) {
            yield* Effect.logWarning(
              "engine run failure finalization retry",
              {
                runId: input.run.id,
                attemptId: input.attempt.id,
                cause: writeCause,
              },
            );
            // Persistent storage failures must not flood the same disk.
            nextRetryWarningAt = DateTime.add(now, { minutes: 10 });
          }
          return yield* Effect.fail(writeCause);
        }),
      ),
      Effect.retry({
        schedule: Schedule.exponential("1 second").pipe(
          Schedule.modifyDelay(({ duration }) =>
            Effect.succeed(Duration.min(duration, Duration.seconds(30))),
          ),
        ),
      }),
      // Startup may cancel the consumer and fail its own terminal
      // write. Only service shutdown or the atomic gate ends recovery.
      Effect.forkIn(scope),
      Effect.flatMap(Fiber.join),
    );
  });
  return { failRootRunAfterIngestion };
};
