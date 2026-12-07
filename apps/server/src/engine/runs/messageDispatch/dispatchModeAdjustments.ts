import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { ConversationMessage, RunId, ThreadProjection } from "@mp-lb/simplkode-contracts";
import { isSlashCommand } from "@mp-lb/simplkode-shared/composerTrigger";
import {
  isActiveRun,
  isNativeMaintenanceCommand,
  providerSwitchWaitsForTurn,
  providerTurnCapabilities,
} from "../../commands/CommandPolicy.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { Steering } from "../steering.ts";
import type { DispatchMode, MessageDispatchCommand, QueuedRunStop } from "./types.ts";

/** The rules that move a message between steering the running turn and queuing behind it. */
export const makeDispatchModeAdjustments = (ctx: OrchestratorContext & Steering) => {
  const {
    commandPolicy,
    ensureSteeringMessage,
    mapDispatchError,
    providerAdapters,
    providerSessions,
    stopReachedRun,
  } = ctx;

  // A steer that switches provider needs a new turn. A provider that cannot restart its
  // turn for new input takes it after the turn, like a provider that cannot steer at all.
  // An explicit steer that Stop reached still fails below.
  const waitForTurnOnProviderSwitch = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    dispatchMode: DispatchMode,
  ) {
    if (dispatchMode.type === "steer_active" && command.modelSelection !== undefined) {
      const targetRunId = dispatchMode.targetRunId;
      const target = projection.runs.find((run) => run.id === targetRunId);
      if (
        target !== undefined &&
        isActiveRun(target) &&
        target.providerInstanceId !== command.modelSelection.instanceId &&
        !(yield* stopReachedRun(command, command.threadId, target.id))
      ) {
        // Before the provider session starts, the adapter's capabilities stand in for its own.
        const turns =
          providerTurnCapabilities(projection, target) ??
          (yield* providerAdapters.get(target.providerInstanceId).pipe(
            Effect.flatMap((adapter) => adapter.getCapabilities()),
            mapDispatchError(command),
          )).turns;
        if (providerSwitchWaitsForTurn(turns)) {
          return { type: "queue_after_active" } satisfies DispatchMode;
        }
      }
    }
    return dispatchMode;
  });

  // A provider that can stop a turn but not restart it with new input runs a
  // restart as the next turn: first in the queue, with the running turn stopped.
  const restartAsNextTurn = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    resolvedMode: DispatchMode,
    resolvedStop: QueuedRunStop | undefined,
  ) {
    let dispatchMode = resolvedMode;
    let queuedRunStop = resolvedStop;
    if (dispatchMode.type === "restart_active" && !isNativeMaintenanceCommand(command)) {
      const targetRunId = dispatchMode.targetRunId;
      const target = projection.runs.find((run) => run.id === targetRunId);
      const providerSessionId = projection.providerThreads.find(
        (candidate) => candidate.id === target?.providerThreadId,
      )?.providerSessionId;
      const turns = projection.providerSessions.find((session) => session.id === providerSessionId)
        ?.capabilities.turns;
      const targetMessage = projection.messages.find(
        (message) => message.id === target?.userMessageId,
      );
      if (
        target?.status === "running" &&
        turns !== undefined &&
        turns.supportsInterrupt &&
        turns.supportsQueuedMessages &&
        !turns.supportsSteeringByInterruptRestart &&
        (targetMessage === undefined || !isNativeMaintenanceCommand(targetMessage)) &&
        !(yield* stopReachedRun(command, command.threadId, target.id))
      ) {
        // The restart replaces the stopped turn, so an older held queue does not hold it.
        queuedRunStop = {
          runId: target.id,
          reason: "Stopped to send a new message",
          skipsHeldQueue: true,
        };
        dispatchMode = { type: "queue_after_active" };
      }
    }
    return { dispatchMode, queuedRunStop };
  });

  // Steer mailbox deliveries, delegated task questions, and command notices
  // into an active goal under the thread lock: queued behind a long turn or a
  // goal run, they are never seen. Never interrupt/restart a turn for one.
  const steerNoticeIntoActiveRun = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    dispatchMode: DispatchMode,
    delegatedCompletion: ConversationMessage["delegatedCompletion"] | undefined,
    freshContext: boolean,
  ) {
    const noticeKind = command.notification?.source.kind;
    const commandNotice = noticeKind === "command" && command.creationSource === "server";
    if (
      !freshContext &&
      // A steer follow-up was declined by the active turn; steering it again loses it.
      command.steerFollowUpOfRunId === undefined &&
      // Steering refuses a command, so a notice that reads like one stays queued.
      !isSlashCommand(command) &&
      (delegatedCompletion !== undefined
        ? delegatedCompletion.taskIds.every(
            (id) =>
              projection.subagents.find((task) => task.id === id)?.completionWake === "always",
          )
        : noticeKind === "delegated_task" || commandNotice)
    ) {
      const active = projection.runs.find((run) => run.status === "running");
      const providerThread = projection.providerThreads.find(
        (row) => row.id === active?.providerThreadId,
      );
      const activeTurn = projection.providerTurns.find(
        (turn) => turn.runAttemptId === active?.activeAttemptId && turn.status === "running",
      );
      const activeMessage = projection.messages.find(
        (message) => message.id === active?.userMessageId,
      );
      if (
        active !== undefined &&
        activeTurn !== undefined &&
        providerThread?.providerSessionId != null &&
        (!commandNotice || providerThread.goal?.status === "active") &&
        (activeMessage === undefined || !isNativeMaintenanceCommand(activeMessage))
      ) {
        const session = yield* providerSessions
          .get(providerThread.providerSessionId)
          .pipe(Effect.orElseSucceed(() => Option.none()));
        if (
          Option.isSome(session) &&
          session.value.providerSession.capabilities.turns.supportsActiveSteering &&
          session.value.providerSession.capabilities.turns.activeSteeringInterruptsTools !== true &&
          !(yield* stopReachedRun(command, command.threadId, active.id))
        ) {
          return { type: "steer_active", targetRunId: active.id } satisfies DispatchMode;
        }
      }
    }
    return dispatchMode;
  });

  // A steer at a run whose provider turn is not running yet waits in the queue until it is.
  const deferSteerUntilTurnRuns = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    resolvedMode: DispatchMode,
  ) {
    let dispatchMode = resolvedMode;
    let steerWhenReadyRunId: RunId | undefined;
    if (dispatchMode.type === "steer_active") {
      const targetRunId = dispatchMode.targetRunId;
      const target = projection.runs.find((run) => run.id === targetRunId);
      if (
        (target?.status === "starting" ||
          (target?.status === "running" &&
            !projection.providerTurns.some(
              (turn) => turn.runAttemptId === target.activeAttemptId && turn.status === "running",
            ))) &&
        !(yield* stopReachedRun(command, command.threadId, target.id))
      ) {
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
        yield* ensureSteeringMessage(command, command);
        steerWhenReadyRunId = target.id;
        dispatchMode = { type: "queue_after_active" };
      }
    }
    return { dispatchMode, steerWhenReadyRunId };
  });

  return {
    waitForTurnOnProviderSwitch,
    restartAsNextTurn,
    steerNoticeIntoActiveRun,
    deferSteerUntilTurnRuns,
  };
};

export type DispatchModeAdjustments = ReturnType<typeof makeDispatchModeAdjustments>;
