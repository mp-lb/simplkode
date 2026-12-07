import * as Effect from "effect/Effect";
import type { ModelSelection, RunId, ThreadProjection } from "@mp-lb/simplkode-contracts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { Steering } from "../steering.ts";
import type { DispatchPlan, DispatchRefs } from "./types.ts";

/** Hands a message that steers or restarts the running turn to steering. */
export const makeSteerIntoActiveRun = (ctx: OrchestratorContext & Steering) => {
  const { dispatchSteerIntoRun, ensureGoalCommandSupported } = ctx;

  const steerIntoActiveRun = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly plan: DispatchPlan;
    readonly modelSelection: ModelSelection;
    readonly targetRunId: RunId;
    readonly forceRestart: boolean;
  }) {
    const { refs, projection, plan, modelSelection, targetRunId } = input;
    const { command, events, effects } = refs;
    const { delegatedCompletion, notification } = plan;
    yield* ensureGoalCommandSupported(command, command, modelSelection.instanceId);
    yield* dispatchSteerIntoRun({
      command,
      events,
      effects,
      projection,
      modelSelection:
        delegatedCompletion === undefined && notification === undefined
          ? modelSelection
          : (projection.runs.find((run) => run.id === targetRunId)?.modelSelection ??
            modelSelection),
      delegatedCompletion,
      ...(notification === undefined ? {} : { notification }),
      targetRunId,
      messageId: command.messageId,
      text: plan.dispatchText,
      attachments: command.attachments,
      createdBy: command.createdBy,
      creationSource: command.creationSource,
      ...(command.scheduledTaskId === undefined
        ? {}
        : { scheduledTaskId: command.scheduledTaskId }),
      ...(command.senderThreadId === undefined ? {} : { senderThreadId: command.senderThreadId }),
      ...(command.idleCompaction === undefined ? {} : { idleCompaction: command.idleCompaction }),
      forceRestart: input.forceRestart,
    });
  });

  return { steerIntoActiveRun };
};
