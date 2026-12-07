import * as Effect from "effect/Effect";
import {
  latestProviderTurnForAttempt,
  parseGoalCommand,
  type GoalCommand,
  type ProviderInstanceId,
  type ThreadProjection,
} from "@mp-lb/simplkode-contracts";
import {
  goalCommandStopsActiveRun,
  isActiveRun,
  isNativeMaintenanceCommand,
  resolveMessageDispatch,
  resolveMessageDispatchIntent,
} from "../../commands/CommandPolicy.ts";
import { isLiveRun } from "../runHelpers.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { DispatchMode, MessageDispatchCommand, QueuedRunStop } from "./types.ts";

/** Picks how a message is delivered: start, queue, steer or restart, and what a goal command stops. */
export const makeDispatchModeResolution = (ctx: OrchestratorContext) => {
  const { goalDriverFor, mapDispatchError, projectionStore, stopReachedRun } = ctx;

  const resolveGoalCommand = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    providerInstanceId: ProviderInstanceId,
  ) {
    // Native goal commands must not steer an existing turn.
    const parsedGoalCommand = parseGoalCommand(command);
    return parsedGoalCommand === null ||
      (yield* goalDriverFor(command, providerInstanceId)) === undefined
      ? null
      : parsedGoalCommand;
  });

  const resolveRequestedDispatchMode = (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    goalCommand: GoalCommand | null,
  ): DispatchMode => {
    // A goal command keeps the run it was sent at; the goal handling below queues it.
    const dispatchMode =
      goalCommand === null
        ? resolveMessageDispatch(projection, command)
        : resolveMessageDispatchIntent(projection, command.dispatchMode, command.deliveryIntent);
    if (dispatchMode.type === "steer_active" || dispatchMode.type === "restart_active") {
      const targetRunId = dispatchMode.targetRunId;
      const target = projection.runs.find((run) => run.id === targetRunId);
      const turn = latestProviderTurnForAttempt(
        projection.providerTurns.filter((candidate) => candidate.nodeId === target?.rootNodeId),
        target?.activeAttemptId,
      );
      // The client may still show a running turn while its completion is being
      // projected. Preserve the submission as a new turn when steering is too late.
      if (
        target !== undefined &&
        (target.status === "completed" ||
          (dispatchMode.type === "restart_active" && !isActiveRun(target)) ||
          ((target.status === "running" || target.status === "waiting") &&
            turn !== undefined &&
            (turn.status === "completed" ||
              (dispatchMode.type === "restart_active" &&
                turn.status !== "pending" &&
                turn.status !== "running"))))
      ) {
        return { type: "start_immediately" };
      }
    }
    return dispatchMode;
  };

  // An agent's automatic send must not overtake its own earlier message still queued
  // (e.g. behind /compact), or the agent receives them out of send order. A message it
  // explicitly queued as a later turn is no such barrier.
  const agentHasEarlierQueuedMessage = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
  ) {
    const queuedRuns = projection.runs.filter(
      (run) => run.status === "queued" && run.queueHeld !== true && run.explicitQueue !== true,
    );
    if (queuedRuns.length === 0) return false;
    const queuedMessages = yield* projectionStore
      .getMessagesById(
        command.threadId,
        queuedRuns.map((run) => run.userMessageId),
      )
      .pipe(mapDispatchError(command));
    return [...queuedMessages.values()].some(
      (message) =>
        message.createdBy === "agent" && message.senderThreadId === command.senderThreadId,
    );
  });

  const resolveDispatchMode = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    goalCommand: GoalCommand | null,
    freshContext: boolean,
  ) {
    let dispatchMode = resolveRequestedDispatchMode(command, projection, goalCommand);
    // Stop leaves the run reading as running until its provider stops. A plain
    // send in that window queues behind the stopped queue instead of steering
    // text the agent never receives, and like any user send it releases the
    // hold; an explicit steer still fails below.
    if (
      command.deliveryIntent === "auto" &&
      (dispatchMode.type === "steer_active" || dispatchMode.type === "restart_active") &&
      (yield* stopReachedRun(command, command.threadId, dispatchMode.targetRunId))
    ) {
      dispatchMode = { type: "queue_after_active" };
    }
    if (
      command.deliveryIntent === "auto" &&
      command.createdBy === "agent" &&
      (dispatchMode.type === "steer_active" || dispatchMode.type === "restart_active") &&
      (yield* agentHasEarlierQueuedMessage(command, projection))
    ) {
      dispatchMode = { type: "queue_after_active" };
    }
    // An explicit restart that Stop reached has only its start left, so it
    // queues behind the stopping run like any other start.
    if (
      dispatchMode.type === "restart_active" &&
      (yield* stopReachedRun(command, command.threadId, dispatchMode.targetRunId))
    ) {
      dispatchMode = { type: "start_immediately" };
    }
    if (
      freshContext &&
      (dispatchMode.type === "steer_active" || dispatchMode.type === "restart_active")
    ) {
      dispatchMode = { type: "queue_after_active" };
    }
    return dispatchMode;
  });

  const applyGoalCommand = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    goalCommand: GoalCommand | null,
    resolvedMode: DispatchMode,
  ) {
    let dispatchMode = resolvedMode;
    let queuedRunStop: QueuedRunStop | undefined;
    if (goalCommand !== null) {
      // A goal command never joins a running turn. One that starts or ends goal
      // work stops the run and goes first in the queue; the rest wait. A send
      // that asked to be queued (no delivery intent) only queues, and a run
      // that is only finishing or running background work is never stopped.
      const target =
        resolvedMode.type === "steer_active" || resolvedMode.type === "restart_active"
          ? projection.runs.find((run) => run.id === resolvedMode.targetRunId)
          : resolvedMode.type === "queue_after_active" && command.deliveryIntent !== undefined
            ? projection.runs.findLast(isLiveRun)
            : undefined;
      if (target !== undefined) {
        const goal = projection.providerThreads.find(
          (candidate) => candidate.id === target.providerThreadId,
        )?.goal;
        const targetMessage = projection.messages.find(
          (message) => message.id === target.userMessageId,
        );
        if (
          isLiveRun(target) &&
          goalCommandStopsActiveRun(goalCommand, goal?.status ?? null) &&
          (targetMessage === undefined || !isNativeMaintenanceCommand(targetMessage)) &&
          !(yield* stopReachedRun(command, command.threadId, target.id))
        ) {
          queuedRunStop = { runId: target.id, reason: "Stopped to apply /goal" };
        }
        dispatchMode = { type: "queue_after_active" };
      }
    }
    return { dispatchMode, queuedRunStop };
  });

  return { resolveGoalCommand, resolveDispatchMode, applyGoalCommand };
};

export type DispatchModeResolution = ReturnType<typeof makeDispatchModeResolution>;
