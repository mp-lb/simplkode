import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { ModelSelection, ThreadProjection } from "@mp-lb/simplcode-contracts";
import { isActiveRun } from "../../commands/CommandPolicy.ts";
import { dispatchProviderThread } from "../../providerSessions/providerThreadSelection.ts";
import { isBufferedProviderNotification } from "../../subagents/NotificationMailbox.ts";
import { followsCurrentConversation, queueTailModelSelection } from "../queueHelpers.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { DispatchPlan, DispatchRefs, MessageDispatchCommand, RunPlacement } from "./types.ts";

/** Decides whether a message that doesn't steer starts a run now or queues, and on which model. */
export const makeRunPlacement = (ctx: OrchestratorContext) => {
  const { emit, ensureGoalCommandSupported } = ctx;

  const resolveRunPlacement = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    plan: DispatchPlan,
    requestedModelSelection: ModelSelection,
  ) {
    const { delegatedCompletion, dispatchMode, freshContext } = plan;
    let modelSelection = requestedModelSelection;
    const activeProviderThread = dispatchProviderThread(
      projection,
      { ...command, delegatedCompletion },
      freshContext,
    );
    const activeRun = projection.runs.find(isActiveRun);
    // A steer whose run already ended still keeps its place in the queue.
    const steerFollowUpSource =
      command.steerFollowUpOfRunId === undefined
        ? undefined
        : projection.runs.find((run) => run.id === command.steerFollowUpOfRunId);
    const queueBehindRun = activeRun ?? steerFollowUpSource;
    const startsOrQueuesRun =
      dispatchMode.type === "start_immediately" ||
      dispatchMode.type === "queue_after_active";
    const shouldQueue = queueBehindRun !== undefined && startsOrQueuesRun;
    // An explicit pick queued ahead reaches the thread only when its run starts. A goal or
    // restart command that stops the active run goes first, so nothing queued applies before it.
    // Buffered provider wakes drain output their own provider already produced.
    const incomingMessage = { ...command, delegatedCompletion };
    // A message that names no model runs on the thread's pick when it starts, not a copy from now.
    const followsThreadSelection =
      command.modelSelection === undefined &&
      (command.scheduledTaskId !== undefined ||
        (shouldQueue &&
          !followsCurrentConversation(incomingMessage) &&
          !isBufferedProviderNotification(incomingMessage)));
    if (
      shouldQueue &&
      // A steer whose run ended keeps the thread's selection, as it did before it queued.
      queueBehindRun !== steerFollowUpSource &&
      plan.steerWhenReadyRunId === undefined &&
      command.modelSelection === undefined &&
      plan.queuedRunStop === undefined &&
      !followsCurrentConversation(incomingMessage) &&
      !isBufferedProviderNotification(incomingMessage)
    ) {
      modelSelection = queueTailModelSelection(projection);
    }
    yield* ensureGoalCommandSupported(command, command, modelSelection.instanceId);
    const placement: RunPlacement = {
      activeProviderThread,
      activeRun,
      steerFollowUpSource,
      queueBehindRun: shouldQueue ? queueBehindRun : undefined,
      startsOrQueuesRun,
      followsThreadSelection,
      modelSelection,
    };
    return placement;
  });

  // Client messages resume held queues; server continuations and scheduled tasks do not.
  // Provider failure or usage limits re-hold the queue.
  const releaseHeldQueue = Effect.fnUntraced(function* (
    { command, events }: DispatchRefs,
    projection: ThreadProjection,
    startsOrQueuesRun: boolean,
  ) {
    const sentByUserFromClient =
      command.steerFollowUpOfRunId === undefined &&
      command.createdBy === "user" &&
      (command.creationSource === "web" || command.creationSource === "mobile") &&
      command.scheduledTaskId === undefined;
    const heldRunsToRelease =
      sentByUserFromClient && startsOrQueuesRun
        ? projection.runs.filter((run) => run.status === "queued" && run.queueHeld === true)
        : [];
    const releasedAt = yield* DateTime.now;
    for (const held of heldRunsToRelease) {
      yield* emit(
        events,
        command,
      )({
        type: "run.updated",
        threadId: command.threadId,
        runId: held.id,
        providerInstanceId: held.providerInstanceId,
        occurredAt: releasedAt,
        payload: { ...held, queueHeld: false },
      });
    }
    return heldRunsToRelease;
  });

  return { resolveRunPlacement, releaseHeldQueue };
};
