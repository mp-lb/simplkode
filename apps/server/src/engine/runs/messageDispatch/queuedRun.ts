import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type {
  ModelSelection,
  NodeId,
  ProviderSession,
  ProviderThread,
  Run,
  RunId,
  ThreadProjection,
} from "@mp-lb/simplkode-contracts";
import { rootProviderThreadsForProvider } from "../../providerSessions/providerThreadSelection.ts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import { nextRunOrdinal } from "../runHelpers.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { RunInterruptCommands } from "../runInterruptCommands.ts";
import type { QueuedRunEvents } from "./queuedRunEvents.ts";
import { buildQueuedRunRecords } from "./queuedRunRecords.ts";
import type {
  DispatchPlan,
  DispatchRefs,
  MessageDispatchCommand,
  RunPlacement,
} from "./types.ts";

/** Queues a message as a new run behind the active one. */
export const makeQueuedRun = (
  ctx: OrchestratorContext & RunInterruptCommands,
  queuedRunEvents: QueuedRunEvents,
) => {
  const {
    checkpointService,
    commandPolicy,
    getProjectionWithPendingEvents,
    idAllocator,
    mapDispatchError,
    providerAdapters,
    runtimePolicy,
    stopReachedRun,
    stopRunForQueuedCommand,
  } = ctx;
  const { emitQueuedRun } = queuedRunEvents;

  /** Picks the provider thread the queued run continues, checking its provider can queue. */
  const resolveQueuedProviderThread = Effect.fnUntraced(function* (
    command: MessageDispatchCommand,
    projection: ThreadProjection,
    placement: RunPlacement,
    queueBehindRun: Run,
    freshContext: boolean,
  ) {
    const { activeProviderThread, modelSelection } = placement;
    const queueProviderThread =
      activeProviderThread ??
      projection.providerThreads.find(
        (candidate) => candidate.id === queueBehindRun.providerThreadId,
      );
    if (queueProviderThread === undefined) {
      return yield* new OrchestratorDispatchError({
        commandId: command.commandId,
        commandType: command.type,
        cause: `Active run ${queueBehindRun.id} has no provider thread for queued dispatch.`,
      });
    }
    const now = yield* DateTime.now;
    const ordinal = nextRunOrdinal(projection);
    const runId = idAllocator.derive.run({ threadId: command.threadId, ordinal });
    const targetProviderThread = freshContext
      ? undefined
      : modelSelection.instanceId === queueProviderThread.providerInstanceId
        ? queueProviderThread
        : rootProviderThreadsForProvider(projection, modelSelection.instanceId)[0];
    const queuedAdapter = yield* providerAdapters
      .get(modelSelection.instanceId)
      .pipe(mapDispatchError(command));
    const selectedProviderSession =
      targetProviderThread?.providerSessionId === null ||
      targetProviderThread?.providerSessionId === undefined
        ? undefined
        : projection.providerSessions.find(
            (candidate) => candidate.id === targetProviderThread.providerSessionId,
          );
    const queuedCapabilities =
      selectedProviderSession?.capabilities ??
      (yield* queuedAdapter.getCapabilities().pipe(mapDispatchError(command)));
    yield* mapDispatchError(command)(
      commandPolicy.ensureQueuedMessages({
        commandId: command.commandId,
        threadId: command.threadId,
        providerInstanceId: modelSelection.instanceId,
        capabilities: queuedCapabilities,
      }),
    );
    const queuedProviderThread: ProviderThread = targetProviderThread ?? {
      id: idAllocator.derive.providerThread({
        driver: queuedAdapter.driver,
        nativeThreadId: `pending:${runId}`,
      }),
      driver: queuedAdapter.driver,
      providerInstanceId: modelSelection.instanceId,
      providerSessionId: null,
      appThreadId: command.threadId,
      ownerNodeId: null,
      nativeThreadRef: null,
      nativeConversationHeadRef: null,
      status: "not_loaded",
      firstRunOrdinal: null,
      lastRunOrdinal: null,
      handoffIds: [],
      createdAt: now,
      updatedAt: now,
    };
    return { now, ordinal, runId, targetProviderThread, selectedProviderSession, queuedProviderThread };
  });

  const prepareQueuedCheckpointScope = (input: {
    readonly command: MessageDispatchCommand;
    readonly projection: ThreadProjection;
    readonly modelSelection: ModelSelection;
    readonly runId: RunId;
    readonly rootNodeId: NodeId;
    readonly queuedProviderThread: ProviderThread;
    readonly selectedProviderSession: ProviderSession | undefined;
    readonly now: DateTime.Utc;
  }) => {
    const { command, projection, modelSelection, runId, rootNodeId, queuedProviderThread } = input;
    const { selectedProviderSession, now } = input;
    return runtimePolicy
      .resolve({ thread: projection.thread, modelSelection })
      .pipe(
        Effect.flatMap((resolvedRuntimePolicy) =>
          checkpointService.prepareRootRunScope({
            threadId: command.threadId,
            runId,
            rootNodeId,
            providerThreadId: queuedProviderThread.id,
            cwd:
              resolvedRuntimePolicy.cwd ??
              selectedProviderSession?.cwd ??
              projection.thread.cwd ??
              process.cwd(),
            createdAt: now,
          }),
        ),
        Effect.mapError(
          (cause) =>
            new OrchestratorDispatchError({
              commandId: command.commandId,
              commandType: command.type,
              cause,
            }),
        ),
      );
  };

  /** Where the queued run goes in the queue, and whether a held queue holds it. */
  const placeInQueue = Effect.fnUntraced(function* (input: {
    readonly command: MessageDispatchCommand;
    readonly projection: ThreadProjection;
    readonly plan: DispatchPlan;
    readonly placement: RunPlacement;
    readonly heldRunsToRelease: ReadonlyArray<Run>;
  }) {
    const { command, projection, heldRunsToRelease } = input;
    const { queuedRunStop } = input.plan;
    const { activeRun, steerFollowUpSource } = input.placement;
    const queueIsHeld = projection.runs.some(
      (candidate) => candidate.status === "queued" && candidate.queueHeld === true,
    );
    // Buffered wakes need an engine run for output the CLI already started producing.
    // Stop still holds wakes that arrive before the active run settles.
    const wakeSkipsHold =
      activeRun !== undefined &&
      queueIsHeld &&
      command.createdBy === "agent" &&
      command.creationSource === "provider" &&
      !(yield* stopReachedRun(command, command.threadId, activeRun.id));
    let steerFollowUpQueuePosition: number | undefined;
    if (command.steerFollowUpAfterRunOrdinal !== undefined) {
      const afterRunOrdinal = command.steerFollowUpAfterRunOrdinal;
      const steerOrdinal =
        projection.turnItems.find(
          (item) => item.type === "user_message" && item.messageId === command.messageId,
        )?.ordinal ?? -1;
      // Earlier declined steers have newer runs but retain their original turn-item ordinals.
      const earlierSteerMessageIds = new Set(
        projection.turnItems.flatMap((item) =>
          item.type === "user_message" && item.ordinal < steerOrdinal ? [item.messageId] : [],
        ),
      );
      steerFollowUpQueuePosition =
        Math.max(
          0,
          ...projection.runs
            .filter(
              (candidate) =>
                candidate.status === "queued" &&
                (candidate.ordinal <= afterRunOrdinal ||
                  earlierSteerMessageIds.has(candidate.userMessageId)),
            )
            .map((candidate) => candidate.queuePosition ?? candidate.ordinal),
        ) + 1;
    }
    // A restart cancels its run; nobody knows whether the provider read the steer, so a person decides.
    const queueHeld =
      steerFollowUpSource?.status === "cancelled" ||
      (heldRunsToRelease.length === 0 &&
        queueIsHeld &&
        !wakeSkipsHold &&
        queuedRunStop?.skipsHeldQueue !== true);
    const queuePosition =
      queuedRunStop !== undefined
        ? 1
        : (steerFollowUpQueuePosition ??
          Math.max(
            0,
            ...projection.runs
              .filter((candidate) => candidate.status === "queued")
              .map((candidate) => candidate.queuePosition ?? candidate.ordinal),
          ) + 1);
    return { queueHeld, queuePosition, steerFollowUpQueuePosition };
  });

  const queueRun = Effect.fnUntraced(function* (input: {
    readonly refs: DispatchRefs;
    readonly projection: ThreadProjection;
    readonly plan: DispatchPlan;
    readonly placement: RunPlacement;
    readonly queueBehindRun: Run;
    readonly heldRunsToRelease: ReadonlyArray<Run>;
    readonly continuedTaskId: Run["delegatedTaskId"];
  }) {
    const { refs, projection, plan, placement, heldRunsToRelease } = input;
    const { command, events, effects } = refs;
    const { modelSelection } = placement;
    const target = yield* resolveQueuedProviderThread(
      command,
      projection,
      placement,
      input.queueBehindRun,
      plan.freshContext,
    );
    const { now, ordinal, runId, queuedProviderThread } = target;
    const attemptId = idAllocator.derive.runAttempt({ runId, attemptOrdinal: 1 });
    const rootNodeId = idAllocator.derive.rootNode({ runId });
    const checkpointScope = yield* prepareQueuedCheckpointScope({
      command,
      projection,
      modelSelection,
      runId,
      rootNodeId,
      queuedProviderThread,
      selectedProviderSession: target.selectedProviderSession,
      now,
    });
    const queue = yield* placeInQueue({ command, projection, plan, placement, heldRunsToRelease });
    const records = buildQueuedRunRecords({
      command,
      plan,
      placement,
      modelSelection,
      runId,
      ordinal,
      attemptId,
      rootNodeId,
      queuedProviderThread,
      checkpointScope,
      queueHeld: queue.queueHeld,
      queuePosition: queue.queuePosition,
      continuedTaskId: input.continuedTaskId,
      now,
    });
    yield* emitQueuedRun({
      refs,
      projection,
      records,
      modelSelection,
      targetProviderThread: target.targetProviderThread,
      queuedProviderThread,
      checkpointScope,
      steerFollowUpQueuePosition: queue.steerFollowUpQueuePosition,
      heldRunsToRelease,
      now,
    });
    const { queuedRunStop } = plan;
    if (queuedRunStop !== undefined) {
      return yield* stopRunForQueuedCommand({
        command,
        events,
        effects,
        projection: yield* getProjectionWithPendingEvents(command.threadId, events),
        queuedRunId: runId,
        targetRunId: queuedRunStop.runId,
        reason: queuedRunStop.reason,
        now,
      });
    }
    return;
  });

  return { queueRun };
};
