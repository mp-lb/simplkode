import * as Effect from "effect/Effect";
import type * as ProjectionStore from "../../storage/projections/ProjectionStore.ts";
import * as RunExecutionService from "../RunExecutionService.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStartRunControls } from "../turnStartRunControls.ts";
import type { SettleStartFailure } from "./settleStartFailure.ts";
import type { RunSetup, StartingRun } from "./turnStartState.ts";

/**
 * Reads the background work the run inherits, builds its controls and resolves its runtime
 * policy. Returns undefined when the start stops (settled, or no longer the current attempt).
 */
export const makePrepareRunControls = (
  ctx: TurnStartContext & TurnStartRunControls,
  settleStartFailure: SettleStartFailure,
) => {
  const { makeRunControls, projectionStore, runtimePolicy } = ctx;
  return Effect.fnUntraced(function* (starting: StartingRun) {
    const { input, projection, run, attempt, providerThread } = starting;
    const selectInheritedBackgroundItems = (
      current: ProjectionStore.ProjectionRuntimeRecoveryState,
    ): ReturnType<typeof RunExecutionService.selectInheritedBackgroundTurnItems> =>
      RunExecutionService.selectInheritedBackgroundTurnItems({
        threadId: current.thread.id,
        currentProviderThreadId: providerThread.id,
        currentRunOrdinal: run.ordinal,
        runs: current.runs,
        turnItems: current.turnItems,
      });
    const recoveryResult = yield* Effect.result(
      projectionStore.getRuntimeRecoveryProjection(projection.thread.id),
    );
    if (recoveryResult._tag === "Failure") {
      if (input.willRetry === true) return yield* recoveryResult.failure;
      yield* settleStartFailure(starting, {
        signal: "runtime-recovery-read-failure",
        title: "Couldn't read thread state",
        error: recoveryResult.failure,
      });
      return undefined;
    }
    const inheritedBackgroundTurnItems = selectInheritedBackgroundItems(recoveryResult.success);
    const runControls = makeRunControls({
      threadId: projection.thread.id,
      runId: run.id,
      attemptId: attempt.id,
      providerThreadId: providerThread.id,
      runOrdinal: run.ordinal,
      cwd: projection.thread.cwd,
      inheritedBackgroundTurnItems,
    });
    const { isCurrentAttemptInStatus } = runControls;

    const resolvedRuntimePolicy = yield* runtimePolicy.resolve({
      thread: projection.thread,
      modelSelection: run.modelSelection,
    });
    if (!(yield* isCurrentAttemptInStatus("starting"))) return undefined;
    return { runControls, resolvedRuntimePolicy } satisfies RunSetup;
  });
};
