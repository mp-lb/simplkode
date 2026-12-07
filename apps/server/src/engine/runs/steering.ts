import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import {
  isCompactionCommandMessage,
  type EngineCommand,
  type ConversationMessage,
  type DomainEvent,
  parseGoalCommand,
  PROVIDER_SEND_TURN_MAX_INPUT_CHARS,
} from "@mp-lb/simplkode-contracts";
import { modelSelectionsEqual } from "@mp-lb/simplkode-shared/model";
import { modelSwitchSince } from "../providerSessions/modelSwitch.ts";
import { isSlashCommand } from "@mp-lb/simplkode-shared/composerTrigger";
import {
  goalCommandStopsActiveRun,
  isNativeMaintenanceCommand,
} from "../commands/CommandPolicy.ts";
import type { PendingOrchestrationEffect } from "../effects/EffectOutbox.ts";
import {
  OrchestratorCommandRejectedError,
  OrchestratorDispatchError,
} from "../commands/OrchestratorErrors.ts";
import { isLiveRun } from "./runHelpers.ts";
import { queuedRunModelSelection } from "./queueHelpers.ts";
import type { OrchestratorContext } from "../commands/orchestratorContext.ts";
import type { DelegatedCompletionDelivery } from "../subagents/delegatedCompletionDelivery.ts";
import type { RunInterruptCommands } from "./runInterruptCommands.ts";
import { makeAppendSteeringMessage } from "./steering/appendSteeringMessage.ts";
import { makeBuildRestartRecords } from "./steering/buildRestartRecords.ts";
import { makeDecideSteeringPolicy } from "./steering/decideSteeringPolicy.ts";
import { makeEmitHandoffTurnItem } from "./steering/emitHandoffTurnItem.ts";
import { emitRestartEvents } from "./steering/emitRestartEvents.ts";
import { makePlanSteeringRestart } from "./steering/planSteeringRestart.ts";
import { makePlanSteeringSelection } from "./steering/planSteeringSelection.ts";
import { makePrepareRestartHandoff } from "./steering/prepareRestartHandoff.ts";
import { queueRestartEffect } from "./steering/queueRestartEffect.ts";
import { makeResolveSteerTarget } from "./steering/resolveSteerTarget.ts";
import { makeSteerActiveTurn } from "./steering/steerActiveTurn.ts";
import type { SteerIntoRunInput, SteerState } from "./steering/steerIntoRunTypes.ts";

/** Steering a running turn with a new message, and promoting a queued message to a steer. */
export const makeSteering = (
  ctx: OrchestratorContext &
    DelegatedCompletionDelivery &
    RunInterruptCommands,
) => {
  const {
    acceptDelegatedCompletionDelivery,
    commandPolicy,
    emit,
    ensureGoalCommandSupported,
    goalDriverFor,
    loadProjectionForCommand,
    mapDispatchError,
    nextTurnItemOrdinal,
    providerAdapters,
    stopReachedRun,
    stopRunForQueuedCommand,
  } = ctx;
  const ensureSteeringMessage = Effect.fn("Orchestrator.ensureSteeringMessage")(function* (
    command: Extract<
      EngineCommand,
      { readonly type: "message.dispatch" | "queued-message.promote-to-steer" }
    >,
    message: Pick<ConversationMessage, "text" | "attachments">,
  ) {
    if (message.text.length > PROVIDER_SEND_TURN_MAX_INPUT_CHARS) {
      return yield* new OrchestratorCommandRejectedError({
        commandId: command.commandId,
        commandType: command.type,
        cause: `Message exceeds ${PROVIDER_SEND_TURN_MAX_INPUT_CHARS.toLocaleString("en-US")} characters. Shorten it and try again.`,
      });
    }
    if (isNativeMaintenanceCommand(message)) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause:
          message.text.trim().toLowerCase() === "/compact"
            ? "Context compaction must run as a separate turn. Queue it or wait for the active turn to finish."
            : "Signing out must run as a separate turn. Queue it or wait for the active turn to finish.",
      });
    }
    if (parseGoalCommand(message) !== null) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause:
          "Goal commands must run as a separate turn. Queue it or wait for the active turn to finish.",
      });
    }
  });

  const { resolveSteerTarget } = makeResolveSteerTarget(ctx, { ensureSteeringMessage });
  const { planSteeringSelection } = makePlanSteeringSelection(ctx);
  const { decideSteeringPolicy } = makeDecideSteeringPolicy(ctx);
  const { appendSteeringMessage } = makeAppendSteeringMessage(ctx);
  const { steerActiveTurn } = makeSteerActiveTurn({ appendSteeringMessage });
  const { prepareRestartHandoff } = makePrepareRestartHandoff(ctx);
  const { planSteeringRestart } = makePlanSteeringRestart(ctx, { prepareRestartHandoff });
  const { buildRestartRecords } = makeBuildRestartRecords(ctx);
  const { emitHandoffTurnItem } = makeEmitHandoffTurnItem(ctx);
  const dispatchSteerIntoRun = Effect.fn("Orchestrator.dispatchSteerIntoRun")(function* (
    input: SteerIntoRunInput,
  ) {
    const target = yield* resolveSteerTarget(input);
    const { targetRun, session } = target;
    const now = yield* DateTime.now;
    const emitEvent = emit(input.events, input.command);
    const selectionChanged = !modelSelectionsEqual(targetRun.modelSelection, input.modelSelection);
    const providerInstanceChanged =
      targetRun.providerInstanceId !== input.modelSelection.instanceId;
    const selectionTransition = yield* planSteeringSelection(
      input,
      { targetRun, session },
      selectionChanged,
      providerInstanceChanged,
    );
    const state: SteerState = {
      ...target,
      input,
      now,
      emitEvent,
      selectionChanged,
      providerInstanceChanged,
      selectionTransition,
    };
    const steeringPolicy = yield* decideSteeringPolicy(state);

    if (steeringPolicy === "active_steering") {
      yield* steerActiveTurn(state);
      return;
    }

    const plan = yield* planSteeringRestart(state);
    const records = yield* buildRestartRecords(state, plan);
    yield* emitRestartEvents(state, plan, records);
    // The restart replaces the run's input, so the wake it was running can no longer be
    // settled at its terminal. Its provider turn was running, so the wake already landed.
    yield* acceptDelegatedCompletionDelivery({
      command: input.command,
      events: input.events,
      projection: input.projection,
      messageId: targetRun.userMessageId,
      now,
    });
    const steeringOrdinal = yield* nextTurnItemOrdinal(input.projection);
    const { restartHandoff } = plan;
    if (restartHandoff !== null) {
      yield* emitHandoffTurnItem(state, plan, restartHandoff, steeringOrdinal);
    }
    yield* appendSteeringMessage(state, {
      runId: targetRun.id,
      nodeId: plan.nextRootNodeId,
      providerTurnId: null,
      providerThreadId: plan.restartProviderThread.id,
      providerInstanceId: input.modelSelection.instanceId,
      // Measured on the pre-restart projection, so the rewritten run is not its own baseline.
      ...(restartHandoff === null ? modelSwitchSince(input.projection, input.modelSelection) : {}),
      ordinal: restartHandoff === null ? steeringOrdinal : steeringOrdinal + 1,
    });
    yield* queueRestartEffect(state, plan);
  });

  const dispatchQueuedMessagePromoteToSteer = Effect.fn(
    "Orchestrator.dispatchQueuedMessagePromoteToSteer",
  )(function* (
    command: Extract<EngineCommand, { readonly type: "queued-message.promote-to-steer" }>,
    events: Ref.Ref<Array<DomainEvent>>,
    effects: Ref.Ref<Array<PendingOrchestrationEffect>>,
  ) {
    const projection = yield* loadProjectionForCommand(
      command,
      [
        "runs",
        "nodes",
        "attempts",
        "messages",
        "providerThreads",
        "providerTurns",
        "providerSessions",
        "turnItems",
        "runtimeRequests",
        "subagents",
      ],
      // User messages measure a restart's model switch. Steering reads root and live nodes only.
      { turnItemTypes: ["user_message"], messageRoles: ["user"], omitSettledLeafNodes: true },
    );
    if (projection.thread.archivedAt !== null || projection.thread.deletedAt !== null) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: `Thread ${command.threadId} is not active.`,
      });
    }
    const queuedRun = projection.runs.find((candidate) => candidate.id === command.queuedRunId);
    if (queuedRun === undefined || queuedRun.status !== "queued") {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: `Queued run ${command.queuedRunId} is not queued.`,
      });
    }
    const queuedRootNode =
      queuedRun.rootNodeId === null
        ? undefined
        : projection.nodes.find((candidate) => candidate.id === queuedRun.rootNodeId);
    const queuedAttempt =
      queuedRun.activeAttemptId === null
        ? undefined
        : projection.attempts.find((candidate) => candidate.id === queuedRun.activeAttemptId);
    const queuedMessage = projection.messages.find(
      (candidate) => candidate.id === queuedRun.userMessageId,
    );
    if (
      queuedRootNode === undefined ||
      queuedAttempt === undefined ||
      queuedMessage === undefined
    ) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: `Queued run ${queuedRun.id} is missing message or execution state.`,
      });
    }
    if (
      queuedMessage.delegatedCompletion !== undefined ||
      queuedMessage.notification !== undefined
    ) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: "Automatic completion deliveries cannot be promoted to Steer.",
      });
    }

    const now = yield* DateTime.now;
    const emitEvent = emit(events, command);
    // A scheduled delivery steers on the thread's current pick, so /goal must suit that provider.
    const modelSelection = queuedRunModelSelection(projection, queuedRun);
    const parsedGoalCommand = parseGoalCommand(queuedMessage);
    const goalCommand =
      parsedGoalCommand === null ||
      (yield* goalDriverFor(command, modelSelection.instanceId)) === undefined
        ? null
        : parsedGoalCommand;
    const target = projection.runs.find((run) => run.id === command.targetRunId);
    const targetMessage = projection.messages.find(
      (message) => message.id === target?.userMessageId,
    );
    // A compacting turn cannot take steering input, so steering skips the compaction instead.
    if (
      target !== undefined &&
      targetMessage !== undefined &&
      isCompactionCommandMessage(targetMessage)
    ) {
      if (goalCommand !== null) {
        yield* ensureGoalCommandSupported(command, queuedMessage, modelSelection.instanceId);
      }
      yield* emitEvent({
        type: "run.updated",
        threadId: command.threadId,
        runId: queuedRun.id,
        nodeId: queuedRootNode.id,
        providerInstanceId: queuedRun.providerInstanceId,
        occurredAt: now,
        payload: { ...queuedRun, queuePosition: 1 },
      });
      const stops =
        isLiveRun(target) && !(yield* stopReachedRun(command, command.threadId, target.id));
      return yield* stopRunForQueuedCommand({
        command,
        events,
        effects,
        projection,
        queuedRunId: queuedRun.id,
        targetRunId: stops ? target.id : undefined,
        reason: "Skipped compaction to send a queued message",
        now,
      });
    }
    // Skipping compaction starts the message as its own turn; steering would join the current one.
    if (queuedRun.freshContext === true) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: "A message that starts a fresh session can't steer the current turn.",
      });
    }
    // A steered command replaces the turn's task, so promoting one only moves it first.
    if (goalCommand !== null || isSlashCommand(queuedMessage)) {
      if (goalCommand !== null) {
        yield* ensureGoalCommandSupported(command, queuedMessage, modelSelection.instanceId);
      }
      const goal = projection.providerThreads.find(
        (candidate) => candidate.id === target?.providerThreadId,
      )?.goal;
      yield* emitEvent({
        type: "run.updated",
        threadId: command.threadId,
        runId: queuedRun.id,
        nodeId: queuedRootNode.id,
        providerInstanceId: queuedRun.providerInstanceId,
        occurredAt: now,
        payload: { ...queuedRun, queuePosition: 1 },
      });
      const stops =
        goalCommand !== null &&
        target !== undefined &&
        isLiveRun(target) &&
        goalCommandStopsActiveRun(goalCommand, goal?.status ?? null) &&
        (targetMessage === undefined || !isNativeMaintenanceCommand(targetMessage)) &&
        !(yield* stopReachedRun(command, command.threadId, target.id));
      return yield* stopRunForQueuedCommand({
        command,
        events,
        effects,
        projection,
        queuedRunId: queuedRun.id,
        targetRunId: stops ? target.id : undefined,
        reason: "Stopped to apply /goal",
        now,
      });
    }
    if (
      (target?.status === "starting" ||
        (target?.status === "running" &&
          !projection.providerTurns.some(
            (turn) => turn.runAttemptId === target.activeAttemptId && turn.status === "running",
          ))) &&
      !(yield* stopReachedRun(command, command.threadId, target.id))
    ) {
      yield* ensureSteeringMessage(command, queuedMessage);
      const adapter = yield* providerAdapters
        .get(target.providerInstanceId)
        .pipe(mapDispatchError(command));
      const capabilities = yield* adapter.getCapabilities().pipe(mapDispatchError(command));
      yield* commandPolicy
        .decideSteeringExecution({
          commandId: command.commandId,
          threadId: command.threadId,
          providerInstanceId: target.providerInstanceId,
          capabilities,
        })
        .pipe(mapDispatchError(command));
      yield* emitEvent({
        type: "run.updated",
        threadId: command.threadId,
        runId: queuedRun.id,
        nodeId: queuedRootNode.id,
        providerInstanceId: queuedRun.providerInstanceId,
        occurredAt: now,
        payload: { ...queuedRun, steerWhenReadyRunId: target.id },
      });
      return;
    }
    yield* emitEvent({
      type: "run.updated",
      threadId: command.threadId,
      runId: queuedRun.id,
      nodeId: queuedRootNode.id,
      providerInstanceId: queuedRun.providerInstanceId,
      occurredAt: now,
      payload: {
        ...queuedRun,
        status: "cancelled",
        queuePosition: null,
        completedAt: now,
      },
    });
    yield* emitEvent({
      type: "run-attempt.updated",
      threadId: command.threadId,
      runId: queuedRun.id,
      nodeId: queuedRootNode.id,
      providerInstanceId: queuedRun.providerInstanceId,
      occurredAt: now,
      payload: {
        ...queuedAttempt,
        status: "cancelled",
        completedAt: now,
      },
    });
    yield* emitEvent({
      type: "node.updated",
      threadId: command.threadId,
      runId: queuedRun.id,
      nodeId: queuedRootNode.id,
      providerInstanceId: queuedRun.providerInstanceId,
      occurredAt: now,
      payload: {
        ...queuedRootNode,
        status: "cancelled",
        completedAt: now,
      },
    });

    yield* dispatchSteerIntoRun({
      command,
      events,
      effects,
      projection,
      modelSelection,
      targetRunId: command.targetRunId,
      messageId: queuedMessage.id,
      text: queuedMessage.text,
      attachments: queuedMessage.attachments,
      createdBy: queuedMessage.createdBy,
      creationSource: queuedMessage.creationSource,
      ...(queuedMessage.scheduledTaskId === undefined
        ? {}
        : { scheduledTaskId: queuedMessage.scheduledTaskId }),
      ...(queuedMessage.senderThreadId === undefined
        ? {}
        : { senderThreadId: queuedMessage.senderThreadId }),
      ...(queuedMessage.idleCompaction === undefined
        ? {}
        : { idleCompaction: queuedMessage.idleCompaction }),
      forceRestart: false,
    });
  });
  return { ensureSteeringMessage, dispatchSteerIntoRun, dispatchQueuedMessagePromoteToSteer };
};

export type Steering = ReturnType<typeof makeSteering>;
