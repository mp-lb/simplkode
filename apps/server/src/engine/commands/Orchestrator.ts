
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as EffectOutbox from "../effects/EffectOutbox.ts";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ThreadCommandExecutor from "./ThreadCommandExecutor.ts";
import * as ServerSettings from "../../serverSettings.ts";
import {
  MessageId,
  type NodeId,
  type ConversationMessage,
  type DomainEvent,
  type ServerCommand,
  type StoredEvent,
  type ThreadProjection,
  type ThreadShell,
  type ThreadShellSnapshot,
  type TurnItem,
  RunId,
  ThreadId,
  TurnItemId,
} from "@mp-lb/simplkode-contracts";
import { CheckpointService } from "../checkpoints/CheckpointService.ts";
import { CommandPolicy } from "./CommandPolicy.ts";
import { CommandReceiptStore } from "../storage/CommandReceiptStore.ts";
import { ContextHandoffService } from "../providerSessions/ContextHandoffService.ts";
import { EventSink } from "../storage/EventSink.ts";
import type {
  OrchestrationEffectRequest,
  PendingOrchestrationEffect,
} from "../effects/EffectOutbox.ts";
import {
  type ProjectionRecordField,
  type ProjectionRecordFilter,
  type ProjectionRecords,
  ProjectionStore,
  type ShellSnapshotOptions,
} from "../storage/projections/ProjectionStore.ts";
import { ProviderAdapterRegistry } from "../providerSessions/ProviderAdapterRegistry.ts";
import { ProviderSessionManager } from "../providerSessions/ProviderSessionManager.ts";
import { ProviderSwitchService } from "../providerSessions/ProviderSwitchService.ts";
import { RuntimePolicy } from "../providerSessions/RuntimePolicy.ts";
import {
  OrchestratorDomainEventStreamError,
  OrchestratorProjectionError,
  type OrchestratorError,
} from "./OrchestratorErrors.ts";
import { makeOrchestratorContext } from "./orchestratorContext.ts";
import { makeDelegatedCompletionDelivery } from "../subagents/delegatedCompletionDelivery.ts";
import { makeQueuedRunStart } from "../runs/queuedRunStart.ts";
import { makeQueueRecovery } from "../runs/queueRecovery.ts";
import { makeQueueCommands } from "../runs/queueCommands.ts";
import { makeThreadCommands } from "../threads/threadCommands.ts";
import { makeSubagentStopping } from "../subagents/subagentStopping.ts";
import { makeRunSettlement } from "../runs/runSettlement.ts";
import { makeRunInterruptCommands } from "../runs/runInterruptCommands.ts";
import { makeThreadStop } from "../threads/threadStop.ts";
import { makeSteering } from "../runs/steering.ts";
import { makeMessageDispatch } from "../runs/messageDispatch.ts";
import { makeDelegatedTaskCommands } from "../subagents/delegatedTaskCommands.ts";
import { makeRuntimeRequestCommands } from "../runtimeRequests/runtimeRequestCommands.ts";
import { makeCheckpointCommands } from "../checkpoints/checkpointCommands.ts";
import { makeSecretRequestCommands } from "../runtimeRequests/secretRequestCommands.ts";
import { makeDelegatedTaskFinalization } from "../subagents/delegatedTaskFinalization.ts";
import { makeCommandRouter } from "./routeCommand.ts";
import { bindCommandDispatch } from "./receiptDispatch.ts";
import { makeRunUpdateReactions } from "../runs/runUpdateReactions.ts";
import { makeDelegatedTaskRecovery } from "../subagents/delegatedTaskRecovery.ts";
import { startEventReactions } from "./eventReactions.ts";
export {
  OrchestratorCommandPreviouslyRejectedError,
  OrchestratorDispatchError,
  OrchestratorProjectionError,
  OrchestratorError,
} from "./OrchestratorErrors.ts";

export interface OrchestratorDispatchResult {
  readonly sequence: number;
  readonly storedEvents: ReadonlyArray<StoredEvent>;
  /** The command id was already accepted; analytics skip it. */
  readonly replayed?: true;
}

export interface OrchestratorShape {
  readonly resumeQueuedRuns: Effect.Effect<number, OrchestratorError>;
  readonly recoverDelegatedTasks: Effect.Effect<void>;
  readonly recoverDelegatedTask: (
    threadId: ThreadId,
    options?: { readonly sourceRunId?: RunId; readonly completedRunId?: RunId },
  ) => Effect.Effect<void, OrchestratorProjectionError>;
  /** Commits cancellation with the child's Stop after descendants accept stopping. */
  readonly cancelDelegatedTask: <E, R>(input: {
    readonly parentThreadId: ThreadId;
    readonly taskId: NodeId;
    readonly command: Extract<ServerCommand, { readonly type: "thread.stop" }>;
    readonly stopDescendants: (
      dispatch: OrchestratorShape["dispatch"],
    ) => Effect.Effect<void, E, R>;
  }) => Effect.Effect<void, E | OrchestratorError, R>;
  readonly delegatedTaskResultPending: (
    childThreadId: ThreadId,
    taskId?: NodeId,
  ) => Effect.Effect<boolean, OrchestratorProjectionError>;
  readonly dispatch: (
    command: ServerCommand,
  ) => Effect.Effect<OrchestratorDispatchResult, OrchestratorError>;
  readonly getMessageCount: (threadId: ThreadId) => Effect.Effect<number, OrchestratorError>;
  readonly getMessagesById: (
    threadId: ThreadId,
    messageIds: ReadonlyArray<MessageId>,
  ) => Effect.Effect<
    ReadonlyMap<MessageId, ConversationMessage>,
    OrchestratorError
  >;
  readonly getTurnItem: (input: {
    readonly threadId: ThreadId;
    readonly itemId: TurnItemId;
  }) => Effect.Effect<TurnItem | null, OrchestratorError>;
  readonly getThreadRecords: <K extends ProjectionRecordField>(
    threadId: ThreadId,
    fields: ReadonlyArray<K>,
    filter?: ProjectionRecordFilter,
  ) => Effect.Effect<ProjectionRecords<K>, OrchestratorError>;
  readonly listAppOwnedChildThreadIds: (
    threadId: ThreadId,
  ) => Effect.Effect<ReadonlyArray<ThreadId>, OrchestratorError>;
  readonly getThreadProjection: (
    threadId: ThreadId,
  ) => Effect.Effect<ThreadProjection, OrchestratorError>;
  readonly getThreadSnapshotWindow: (
    threadId: ThreadId,
    options: Parameters<ProjectionStore["Service"]["getThreadSnapshotWindow"]>[1],
  ) => Effect.Effect<
    {
      readonly schemaVersion: number;
      readonly snapshotSequence: number;
      readonly projection: ThreadProjection;
    },
    OrchestratorError
  >;
  readonly getShellSnapshot: (
    options?: ShellSnapshotOptions,
  ) => Effect.Effect<ThreadShellSnapshot, OrchestratorError>;
  readonly getThreadShell: (
    threadId: ThreadId,
  ) => Effect.Effect<ThreadShell | null, OrchestratorError>;
  readonly getThreadEventSequence: (
    threadId: ThreadId,
  ) => Effect.Effect<number, OrchestratorError>;
  readonly streamStoredEvents: Stream.Stream<StoredEvent, OrchestratorError>;
  /** Events arrive projected for the wire and shared by every subscriber; never mutate them. */
  readonly streamStoredEventsFrom: (input?: {
    readonly threadId?: ThreadId;
    readonly afterSequence?: number;
    readonly eventType?: DomainEvent["type"];
  }) => Stream.Stream<StoredEvent, OrchestratorError>;
}

export class Orchestrator extends Context.Service<Orchestrator, OrchestratorShape>()(
  "simplkode/engine/Orchestrator",
) {}

/** What handling one command produces: the events and effects to commit with its receipt. */
export interface CommandOutcome {
  readonly events: ReadonlyArray<DomainEvent>;
  readonly effects: ReadonlyArray<PendingOrchestrationEffect>;
  readonly cancelUnsettledEffects?: {
    readonly effectTypes: ReadonlyArray<OrchestrationEffectRequest["type"]>;
    readonly reason: string;
  };
  readonly updateDelegatedCompletionOnlyRunId?: RunId;
}

const makeOrchestrator = Effect.fn("engine.Orchestrator.layer")(function* () {
  // The context holds the services and helpers every handler shares. Each handler module then
  // gets the context plus the modules it calls, in dependency order; handlers that dispatch
  // follow-up commands reach the receipt dispatch through the context once it's bound.
  const orchestratorContext = yield* makeOrchestratorContext();
  const delegatedCompletionDelivery = makeDelegatedCompletionDelivery(orchestratorContext);
  const queuedRunStart = makeQueuedRunStart(orchestratorContext);
  const queueRecovery = makeQueueRecovery({ ...orchestratorContext, ...queuedRunStart });
  const queueCommands = makeQueueCommands({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
  });
  const threadCommands = makeThreadCommands({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
  });
  const subagentStopping = makeSubagentStopping(orchestratorContext);
  const runSettlement = makeRunSettlement({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...queueCommands,
    ...subagentStopping,
  });
  const runInterruptCommands = makeRunInterruptCommands({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...subagentStopping,
    ...runSettlement,
  });
  const threadStop = makeThreadStop({
    ...orchestratorContext,
    ...subagentStopping,
    ...runSettlement,
    ...runInterruptCommands,
  });
  const steering = makeSteering({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...runInterruptCommands,
  });
  const messageDispatch = makeMessageDispatch({
    ...orchestratorContext,
    ...queuedRunStart,
    ...runInterruptCommands,
    ...steering,
  });
  const delegatedTaskCommands = makeDelegatedTaskCommands({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...messageDispatch,
  });
  const runtimeRequestCommands = makeRuntimeRequestCommands({
    ...orchestratorContext,
    ...messageDispatch,
    ...delegatedTaskCommands,
  });
  const checkpointCommands = makeCheckpointCommands(orchestratorContext);
  const secretRequestCommands = makeSecretRequestCommands(orchestratorContext);
  const delegatedTaskFinalization = makeDelegatedTaskFinalization({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
  });
  const commandRouter = makeCommandRouter({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...queueCommands,
    ...threadCommands,
    ...subagentStopping,
    ...runInterruptCommands,
    ...threadStop,
    ...steering,
    ...messageDispatch,
    ...delegatedTaskCommands,
    ...runtimeRequestCommands,
    ...checkpointCommands,
    ...secretRequestCommands,
  });
  bindCommandDispatch({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...queuedRunStart,
    ...queueRecovery,
    ...commandRouter,
  });
  const runUpdateReactions = yield* makeRunUpdateReactions({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...queuedRunStart,
    ...queueRecovery,
    ...delegatedTaskFinalization,
  });
  const delegatedTaskRecovery = makeDelegatedTaskRecovery({
    ...orchestratorContext,
    ...delegatedCompletionDelivery,
    ...queueRecovery,
    ...delegatedTaskFinalization,
  });
  yield* startEventReactions({
    ...orchestratorContext,
    ...runUpdateReactions,
  });
  const { dispatchWithReceipt, eventSink, projectionStore } = orchestratorContext;
  const { resumeQueuedRuns } = queueRecovery;
  const {
    cancelDelegatedTask,
    delegatedTaskResultPending,
    recoverDelegatedTask,
    recoverDelegatedTasks,
  } = delegatedTaskRecovery;

  const shellProjectionError = (cause: unknown) =>
    new OrchestratorProjectionError({ threadId: ThreadId.make("thread:shell"), cause });

  return Orchestrator.of({
    resumeQueuedRuns,
    recoverDelegatedTasks,
    recoverDelegatedTask,
    cancelDelegatedTask,
    delegatedTaskResultPending,
    dispatch: dispatchWithReceipt,
    getMessageCount: Effect.fn("Orchestrator.getMessageCount")(function (threadId) {
      return projectionStore
        .getMessageCount(threadId)
        .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
    }),
    getMessagesById: Effect.fn("Orchestrator.getMessagesById")(function (threadId, messageIds) {
      return projectionStore
        .getMessagesById(threadId, messageIds)
        .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
    }),
    getTurnItem: Effect.fn("Orchestrator.getTurnItem")(function (input) {
      return projectionStore
        .getTurnItem(input)
        .pipe(
          Effect.mapError(
            (cause) => new OrchestratorProjectionError({ threadId: input.threadId, cause }),
          ),
        );
    }),
    getThreadRecords: Effect.fn("Orchestrator.getThreadRecords")(
      function (threadId, fields, filter) {
        return projectionStore
          .getThreadRecords(threadId, fields, filter)
          .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
      },
    ),
    listAppOwnedChildThreadIds: Effect.fn("Orchestrator.listAppOwnedChildThreadIds")(
      function (threadId) {
        return projectionStore
          .listAppOwnedChildThreadIds(threadId)
          .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
      },
    ),
    getThreadProjection: Effect.fn("Orchestrator.getThreadProjection")(function (threadId) {
      return projectionStore
        .getThreadProjection(threadId)
        .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
    }),
    getThreadSnapshotWindow: Effect.fn("Orchestrator.getThreadSnapshotWindow")(
      function (threadId, options) {
        return projectionStore
          .getThreadSnapshotWindow(threadId, options)
          .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
      },
    ),
    getShellSnapshot: Effect.fn("Orchestrator.getShellSnapshot")(function (options) {
      return projectionStore.getShellSnapshot(options).pipe(Effect.mapError(shellProjectionError));
    }),
    getThreadShell: Effect.fn("Orchestrator.getThreadShell")(function (threadId) {
      return projectionStore
        .getThreadShell(threadId)
        .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
    }),
    getThreadEventSequence: Effect.fn("Orchestrator.getThreadEventSequence")(function (threadId) {
      return eventSink
        .latestSequence({ threadId })
        .pipe(Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })));
    }),
    streamStoredEvents: eventSink.stream().pipe(
      Stream.mapError(
        (cause) =>
          new OrchestratorDomainEventStreamError({
            cause,
          }),
      ),
    ),
    streamStoredEventsFrom: (input) =>
      eventSink.stream({ ...input, bounded: true }).pipe(
        Stream.mapError(
          (cause) =>
            new OrchestratorDomainEventStreamError({
              cause,
            }),
        ),
      ),
  });
});

export const layer: Layer.Layer<
  Orchestrator,
  never,
  | CheckpointService
  | CommandPolicy
  | CommandReceiptStore
  | ContextHandoffService
  | EffectOutbox.EffectOutbox
  | EventSink
  | IdAllocator.IdAllocator
  | ProviderAdapterRegistry
  | ProviderSessionManager
  | ProviderSwitchService
  | ProjectionStore
  | RuntimePolicy
  | ServerSettings.ServerSettingsService
> = Layer.effect(Orchestrator, makeOrchestrator()).pipe(
  Layer.provide(ThreadCommandExecutor.layer),
);
