import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as CommandReceiptStore from "../storage/CommandReceiptStore.ts";
import * as Orchestrator from "../commands/Orchestrator.ts";
import * as ProviderSessionManager from "../providerSessions/ProviderSessionManager.ts";
import * as ThreadCommandExecutor from "../commands/ThreadCommandExecutor.ts";
import * as ServerSettings from "../../serverSettings.ts";
import type { ProjectionRecords, ShellSnapshotOptions } from "../storage/projections/ProjectionStore.ts";
import {
  type BackgroundWaitInput,
  type BackgroundWaitResult,
  CommandId,
  isWorkActive,
  type Actor,
  type EngineCommand,
  type CreationSource,
  type ServerCommand,
  type ThreadProjection,
  type ThreadShellSnapshot,
  ProviderInstanceId,
  resolveSettingsProviderInstanceEnabled,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import {
  derivePendingBackgroundWork,
} from "@mp-lb/simplkode-shared/enginePendingBackgroundWork";
import { ThreadManagementProviderInstanceDisabledError } from "./threadManagementErrors.ts";
export {
  ThreadManagementError,
  ThreadManagementProviderInstanceDisabledError,
} from "./threadManagementErrors.ts";
export { ACTIVE_RUN_STATUSES, isTerminalRunStatus, latestActiveRun } from "./threadRunSelection.ts";

interface ThreadManagementProvenance {
  readonly createdBy: Actor;
  readonly creationSource: CreationSource;
}

export function withCreationProvenance(
  command: EngineCommand,
  provenance: ThreadManagementProvenance,
): EngineCommand {
  switch (command.type) {
    case "thread.create": {
      // Only the server folds in a first message, so a client cannot.
      const { initialMessage: _initialMessage, ...rest } = command;
      return { ...rest, ...provenance };
    }
    case "message.dispatch":
    case "delegated_task.request":
      return { ...command, ...provenance };
    default:
      return command;
  }
}

export interface ThreadManagementServiceShape {
  readonly awaitBackgroundTasks: (
    threadId: ThreadId,
    instanceId: ProviderInstanceId,
    input: BackgroundWaitInput,
  ) => Effect.Effect<BackgroundWaitResult, Error>;
  readonly dispatch: (
    command: ServerCommand,
  ) => Effect.Effect<
    Orchestrator.OrchestratorDispatchResult,
    Orchestrator.OrchestratorError | ThreadManagementProviderInstanceDisabledError
  >;
  readonly getThreadRecords: Orchestrator.Orchestrator["Service"]["getThreadRecords"];
  readonly getThreadProjection: (
    threadId: ThreadId,
  ) => Effect.Effect<ThreadProjection, Orchestrator.OrchestratorError>;
  readonly getThreadSnapshotWindow: Orchestrator.Orchestrator["Service"]["getThreadSnapshotWindow"];
  readonly getShellSnapshot: (
    options?: Pick<
      ShellSnapshotOptions,
      "location" | "threadIds"
    >,
  ) => Effect.Effect<ThreadShellSnapshot, Orchestrator.OrchestratorError>;
  readonly getThreadShell: Orchestrator.Orchestrator["Service"]["getThreadShell"];
  readonly listAppOwnedChildThreadIds: Orchestrator.Orchestrator["Service"]["listAppOwnedChildThreadIds"];
  readonly assertProviderInstanceEnabled: (input: {
    readonly commandId: CommandId;
    readonly instanceId: ProviderInstanceId;
  }) => Effect.Effect<void, ThreadManagementProviderInstanceDisabledError>;
  /** Receipt replays start no work; skip enablement checks with the same command id so settings cannot reject accepted retries. */
  readonly hasReceipt: (commandId: CommandId) => Effect.Effect<boolean>;
  readonly stopDelegatedTasks: (input: {
    readonly threadId: ThreadId;
    readonly commandId: CommandId;
    readonly reason?: string | undefined;
  }) => Effect.Effect<
    void,
    Orchestrator.OrchestratorError | ThreadManagementProviderInstanceDisabledError
  >;
  readonly getThreadEventSequence: Orchestrator.Orchestrator["Service"]["getThreadEventSequence"];
  readonly recoverDelegatedTask: Orchestrator.Orchestrator["Service"]["recoverDelegatedTask"];
  readonly cancelDelegatedTask: Orchestrator.Orchestrator["Service"]["cancelDelegatedTask"];
  readonly delegatedTaskResultPending: Orchestrator.Orchestrator["Service"]["delegatedTaskResultPending"];
  readonly streamStoredEventsFrom: Orchestrator.Orchestrator["Service"]["streamStoredEventsFrom"];
}

export class ThreadManagementService extends Context.Service<
  ThreadManagementService,
  ThreadManagementServiceShape
>()("simplkode/engine/ThreadManagementService") {}

const make = Effect.gen(function* () {
  const sessions = yield* ProviderSessionManager.ProviderSessionManager;
  const orchestrator = yield* Orchestrator.Orchestrator;
  const serverSettings = yield* ServerSettings.ServerSettingsService;
  const receipts = yield* CommandReceiptStore.CommandReceiptStore;

  const assertProviderInstanceEnabled: ThreadManagementServiceShape["assertProviderInstanceEnabled"] =
    (input) =>
      receipts.getByCommandId(input.commandId).pipe(
        Effect.orElseSucceed(() => Option.none()),
        Effect.flatMap((receipt) =>
          Option.isSome(receipt)
            ? Effect.void
            : serverSettings.getSettings.pipe(
                Effect.orDie,
                Effect.flatMap((current) =>
                  resolveSettingsProviderInstanceEnabled(current, input.instanceId)
                    ? Effect.void
                    : new ThreadManagementProviderInstanceDisabledError({
                        instanceId: input.instanceId,
                      }),
                ),
              ),
        ),
      );

  const hasReceipt: ThreadManagementServiceShape["hasReceipt"] = (commandId) =>
    receipts.getByCommandId(commandId).pipe(
      Effect.orElseSucceed(() => Option.none()),
      Effect.map(Option.isSome),
    );

  const getThreadProjection: ThreadManagementServiceShape["getThreadProjection"] = (threadId) =>
    orchestrator.getThreadProjection(threadId);

  const getThreadSnapshotWindow: ThreadManagementServiceShape["getThreadSnapshotWindow"] = (
    threadId,
    options,
  ) =>
    orchestrator.getThreadSnapshotWindow(threadId, options);

  const assertDispatchTargetEnabled = (command: ServerCommand) => {
    switch (command.type) {
      case "message.dispatch":
        return orchestrator.getThreadRecords(command.threadId, []).pipe(
          Effect.flatMap((projection) =>
            assertProviderInstanceEnabled({
              commandId: command.commandId,
              instanceId: (command.modelSelection ?? projection.thread.modelSelection).instanceId,
            }),
          ),
        );
      case "delegated_task.request":
        return assertProviderInstanceEnabled({
          commandId: command.commandId,
          instanceId: command.modelSelection.instanceId,
        });
      default:
        return Effect.void;
    }
  };

  const dispatch: ThreadManagementServiceShape["dispatch"] = (command) =>
    assertDispatchTargetEnabled(command).pipe(Effect.andThen(orchestrator.dispatch(command)));

  // Mirrors what Orchestrator's thread.stop would change; a clause missing here leaves that work running.
  const childNeedsStop = (
    child: ProjectionRecords<"runs" | "providerThreads" | "turnItems" | "subagents">,
  ): boolean => {
    if (child.thread.deletedAt !== null) return false;
    const latestRun = child.runs.findLast((run) => run.status !== "queued");
    const hasStoppableRun = child.runs.some(
      (run) =>
        run.status === "starting" ||
        run.status === "running" ||
        run.status === "queued" ||
        run.delegatedCompletion?.delivery != null,
    );
    const hasPendingRecovery =
      latestRun !== undefined &&
      (latestRun.status === "cancelled" ||
        (latestRun.status === "failed" &&
          (latestRun.restartContinuationOfRunId !== undefined ||
            child.thread.limitRecovery?.runId !== latestRun.id ||
            child.thread.limitRecovery.autoResume !== false)));
    const hasPendingSubagent = child.subagents.some(
      (task) =>
        (task.origin === "provider_native" &&
          task.runId !== null &&
          isWorkActive(task.status)) ||
        (task.origin === "app_owned" &&
          (isWorkActive(task.status) ||
            (task.runId !== null &&
              task.completionDelivery?.state !== "acknowledged" &&
              task.completionDelivery?.state !== "delivered" &&
              task.completionDelivery?.state !== "disposed"))),
    );
    return (
      hasStoppableRun ||
      hasPendingRecovery ||
      child.thread.limitRecovery?.autoResume === true ||
      derivePendingBackgroundWork({
        latestRun,
        providerThreads: child.providerThreads,
        turnItems: child.turnItems,
        activeProviderThreadId: child.thread.activeProviderThreadId,
        runs: child.runs,
      }).length > 0 ||
      hasPendingSubagent
    );
  };

  const stopDelegatedTasks: ThreadManagementServiceShape["stopDelegatedTasks"] = Effect.fn(
    "ThreadManagementService.stopDelegatedTasks",
  )(function* (input) {
    const { subagents } = yield* orchestrator.getThreadRecords(input.threadId, ["subagents"]);
    const failures: Array<
      Orchestrator.OrchestratorError | ThreadManagementProviderInstanceDisabledError
    > = [];
    const activeChildThreadIds = new Set(
      subagents.flatMap((task) =>
        task.origin === "app_owned" &&
        task.childThreadId !== null &&
        isWorkActive(task.status)
          ? [task.childThreadId]
          : [],
      ),
    );
    const stoppedChildThreadIds = new Set<ThreadId>();
    for (const task of subagents) {
      if (task.origin !== "app_owned") continue;
      if (task.childThreadId === null) continue;
      const threadId = task.childThreadId;
      // Follow-up tasks reuse a child thread; walk its subtree only once.
      if (stoppedChildThreadIds.has(threadId)) continue;
      stoppedChildThreadIds.add(threadId);
      yield* Effect.gen(function* () {
        let shouldStop = activeChildThreadIds.has(threadId);
        let hasAppOwnedChildren = true;
        if (!shouldStop) {
          const child = yield* orchestrator.getThreadRecords(
            threadId,
            ["runs", "providerThreads", "turnItems", "subagents"],
            {
              turnItemTypes: ["command_execution", "dynamic_tool", "subagent"],
              turnItemStatuses: ["pending", "running", "waiting"],
            },
          );
          shouldStop = childNeedsStop(child);
          hasAppOwnedChildren = child.subagents.some(
            (childTask) => childTask.origin === "app_owned",
          );
        }
        if (shouldStop) {
          yield* dispatch({
            type: "thread.stop",
            commandId: CommandId.make(`${input.commandId}:stop:${threadId}`),
            threadId,
            stopDelegatedTasks: false,
            ...(input.reason === undefined ? {} : { reason: input.reason }),
          });
        }
        if (hasAppOwnedChildren) {
          yield* stopDelegatedTasks({ threadId, commandId: input.commandId, reason: input.reason });
        }
      }).pipe(
        Effect.catch((error) =>
          Effect.logWarning("Unable to stop a delegated task", {
            parentThreadId: input.threadId,
            threadId,
            error,
          }).pipe(Effect.andThen(Effect.sync(() => failures.push(error)))),
        ),
      );
    }
    if (failures[0] !== undefined) return yield* failures[0];
  });

  const awaitBackgroundTasks: ThreadManagementServiceShape["awaitBackgroundTasks"] = Effect.fn(
    "ThreadManagementService.awaitBackgroundTasks",
  )(function* (threadId, instanceId, input) {
    const { thread, providerThreads } = yield* orchestrator.getThreadRecords(threadId, ["providerThreads"]);
    const providerThread = providerThreads.find((candidate) =>
      candidate.id === thread.activeProviderThreadId &&
      candidate.appThreadId === threadId && candidate.providerInstanceId === instanceId,
    );
    if (thread.deletedAt !== null || providerThread?.providerSessionId == null) {
      return yield* Effect.fail(new Error("No active provider thread for this wait."));
    }
    const runtime = Option.getOrUndefined(yield* sessions.get(providerThread.providerSessionId));
    if (!runtime?.awaitBackgroundTasks) {
      return yield* Effect.fail(new Error("This session cannot mark background tasks."));
    }
    const taskIds = [...new Set(input.taskIds)];
    const { matched } = yield* runtime.awaitBackgroundTasks({
      providerThread,
      taskIds,
      awaited: input.waiting !== false,
      needsUserAction: input.needsUserAction === true && input.waiting !== false,
    }).pipe(Effect.timeout("15 seconds"));
    return { matched, unmatched: taskIds.filter((id) => !matched.includes(id)) };
  });

  return ThreadManagementService.of({
    awaitBackgroundTasks,
    dispatch,
    getThreadRecords: Effect.fn("ThreadManagementService.getThreadRecords")(
      function (threadId, fields, filter) {
        return orchestrator.getThreadRecords(threadId, fields, filter);
      },
    ),
    getThreadProjection,
    getThreadSnapshotWindow,
    getShellSnapshot: orchestrator.getShellSnapshot,
    getThreadShell: orchestrator.getThreadShell,
    listAppOwnedChildThreadIds: orchestrator.listAppOwnedChildThreadIds,
    assertProviderInstanceEnabled,
    hasReceipt,
    stopDelegatedTasks,
    getThreadEventSequence: orchestrator.getThreadEventSequence,
    recoverDelegatedTask: orchestrator.recoverDelegatedTask,
    cancelDelegatedTask: orchestrator.cancelDelegatedTask,
    delegatedTaskResultPending: orchestrator.delegatedTaskResultPending,
    streamStoredEventsFrom: orchestrator.streamStoredEventsFrom,
  });
});

export const layer: Layer.Layer<
  ThreadManagementService,
  never,
  | Orchestrator.Orchestrator
  | ProviderSessionManager.ProviderSessionManager
  | ServerSettings.ServerSettingsService
  | CommandReceiptStore.CommandReceiptStore
> = Layer.effect(ThreadManagementService, make).pipe(
  Layer.provide(ThreadCommandExecutor.layer),
);
