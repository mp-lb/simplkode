import * as Effect from "effect/Effect";
import type { ModelSelection, ThreadProjection } from "@mp-lb/simplcode-contracts";
import { delegatedCompletionWakeDetail } from "../../subagents/delegatedTaskHelpers.ts";
import type { DispatchModeAdjustments } from "./dispatchModeAdjustments.ts";
import type { DispatchModeResolution } from "./dispatchModeResolution.ts";
import { ensureNotificationIsQueued } from "./ensureNotificationIsQueued.ts";
import { resolveDelegatedCompletion } from "./resolveDelegatedCompletion.ts";
import type { DispatchPlan, MessageDispatchCommand } from "./types.ts";

/** Applies every dispatch rule in turn and returns how the message is delivered. */
export const makeDispatchPlan = (
  modeResolution: DispatchModeResolution,
  adjustments: DispatchModeAdjustments,
) => {
  const { resolveGoalCommand, resolveDispatchMode, applyGoalCommand } = modeResolution;
  const {
    waitForTurnOnProviderSwitch,
    restartAsNextTurn,
    steerNoticeIntoActiveRun,
    deferSteerUntilTurnRuns,
  } = adjustments;

  const planDispatch = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    modelSelection: ModelSelection,
  ) {
    const goalCommand = yield* resolveGoalCommand(command, modelSelection.instanceId);
    const freshContext = command.freshContext === true;
    const resolvedMode = yield* resolveDispatchMode(command, projection, goalCommand, freshContext);
    const goal = yield* applyGoalCommand(command, projection, goalCommand, resolvedMode);
    yield* ensureNotificationIsQueued(command, goal.dispatchMode);
    const delegatedCompletion = yield* resolveDelegatedCompletion(
      command,
      projection,
      goal.dispatchMode,
    );
    const switchMode = yield* waitForTurnOnProviderSwitch(command, projection, goal.dispatchMode);
    const restart = yield* restartAsNextTurn(
      command,
      projection,
      switchMode,
      goal.queuedRunStop,
    );
    const noticeMode = yield* steerNoticeIntoActiveRun(
      command,
      projection,
      restart.dispatchMode,
      delegatedCompletion,
      freshContext,
    );
    const notification =
      command.manualContinuationOfRunId === undefined
        ? command.notification
        : {
            source: { kind: "system" as const },
            outcome: "updated" as const,
            summary: "Resumed thread",
          };
    const dispatchText =
      command.manualContinuationOfRunId !== undefined
        ? ""
        : delegatedCompletion === undefined
          ? command.text
          : delegatedCompletionWakeDetail(delegatedCompletion.taskIds, projection.subagents);
    const deferred = yield* deferSteerUntilTurnRuns(command, projection, noticeMode);
    const plan: DispatchPlan = {
      dispatchMode: deferred.dispatchMode,
      freshContext,
      queuedRunStop: restart.queuedRunStop,
      delegatedCompletion,
      notification,
      dispatchText,
      steerWhenReadyRunId: deferred.steerWhenReadyRunId,
    };
    return plan;
  });

  return { planDispatch };
};
