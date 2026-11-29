import * as NodeSqliteClient from "@mp-lb/simplcode-shared/nodeSqliteClient";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as SqlClient from "effect/sql/SqlClient";
import {
  CheckpointId,
  CheckpointScopeId,
  MessageId,
  NodeId,
  type OrchestrationV2AppThread,
  type OrchestrationV2ConversationMessage,
  type OrchestrationV2DomainEvent,
  type OrchestrationV2ExecutionNode,
  type OrchestrationV2PlanArtifact,
  type OrchestrationV2Run,
  type OrchestrationV2ThreadHistoryPage,
  type OrchestrationV2ThreadLinkMetadata,
  type OrchestrationV2ThreadProjection,
  type OrchestrationV2ThreadShell,
  type OrchestrationV2ThreadShellSnapshot,
  type OrchestrationV2TurnItem,
  type PlanId,
  ProviderInstanceId,
  type ProviderThreadId,
  type ProviderTurnId,
  RunId,
  RuntimeRequestId,
  ThreadId,
  TurnItemId,
} from "@mp-lb/simplcode-contracts";
import { type ProjectionStoreV2Error } from "./projectionErrors.ts";
import {
  type ActiveThreadListEntry,
  type ProjectionCheckpointCaptureContext,
  type ProjectionCheckpointRollbackContext,
  type ProjectionLimitRecoveryCandidate,
  type ProjectionPendingUserInputs,
  type ProjectionProviderControlContext,
  type ProjectionProviderControlTarget,
  type ProjectionRecordField,
  type ProjectionRecordFilter,
  type ProjectionRecords,
  type ProjectionRecoveryKind,
  type ProjectionRuntimeRecoveryState,
  type ProjectionRuntimeResponseContext,
  type ProjectionThreadProviderContext,
  type ProjectionTimelinePage,
  type ProjectionTimelinePageOptions,
  type ShellSnapshotOptions,
} from "./projectionTypes.ts";
import { makeProjectionSql } from "./projectionSql.ts";
import { makeRetainedWindow } from "./retainedWindow.ts";
import { makeCanonicalProjection } from "./canonicalProjection.ts";
import { makeThreadRecordReads } from "./threadRecordReads.ts";
import { makeRecordReads } from "./recordReads.ts";
import { makeControlContextReads } from "./controlContextReads.ts";
import { makeRecoveryReads } from "./recoveryReads.ts";
import { makeTimelineReads } from "./timelineReads.ts";
import { makeThreadShellReads } from "./threadShellReads.ts";
import { makeProjectionWriter } from "./projectionWriter.ts";
export {
  ProjectionStoreReadError,
  ProjectionStoreThreadNotFoundError,
  ProjectionStoreV2Error,
} from "./projectionErrors.ts";
export {
  type ActiveThreadListEntry,
  type ProjectionCheckpointCaptureContext,
  type ProjectionCheckpointRollbackContext,
  type ProjectionLimitRecoveryCandidate,
  type ProjectionPendingUserInputs,
  type ProjectionProviderControlContext,
  type ProjectionProviderControlTarget,
  type ProjectionRecordField,
  type ProjectionRecordFilter,
  type ProjectionRecords,
  type ProjectionRecoveryKind,
  type ProjectionRuntimeRecoveryState,
  type ProjectionRuntimeResponseContext,
  type ProjectionThreadProviderContext,
  type ProjectionTimelinePage,
  type ProjectionTimelinePageOptions,
  type ShellSnapshotOptions,
} from "./projectionTypes.ts";
export {
  ProviderBatchProjectionState,
  type ProviderBatchProjection,
  writeThreadTouches,
} from "./providerBatchProjection.ts";
export {
  ORCHESTRATION_V2_PROJECTION_SCHEMA_VERSION,
  encodeProviderThreadPayload,
  encodeSubagentPayload,
  encodeTurnItemPayload,
} from "./projectionCodecs.ts";
export { applyToProjection, emptyProjection } from "./inMemoryProjection.ts";
export { threadShellFromProjection } from "./threadShell.ts";

/** Applies committed events to the projection tables. */
export interface ProjectionWriterShape {
  readonly apply: (
    event: OrchestrationV2DomainEvent,
  ) => Effect.Effect<void, ProjectionStoreV2Error>;
}

/** Thread shells and lists: the summaries the session list shows. */
export interface ThreadShellReadsShape {
  readonly getShellSnapshot: (
    options?: ShellSnapshotOptions,
  ) => Effect.Effect<OrchestrationV2ThreadShellSnapshot, ProjectionStoreV2Error>;
  readonly listActiveSubagentThreadIds: () => Effect.Effect<
    ReadonlyArray<ThreadId>,
    ProjectionStoreV2Error
  >;
  /** Threads that are not deleted, archived ones included. */
  readonly countThreads: () => Effect.Effect<number, ProjectionStoreV2Error>;
  /** Every active thread. */
  readonly listActiveThreads: () => Effect.Effect<ReadonlyArray<ActiveThreadListEntry>, ProjectionStoreV2Error>;
  /**
   * Callers that combine the shell with other reads run this inside their own
   * transaction and the returned decode after it commits, so the shared
   * connection is not held while thousands of rows are converted.
   */
  readonly readShellSnapshot: (
    options?: ShellSnapshotOptions,
  ) => Effect.Effect<
    Effect.Effect<OrchestrationV2ThreadShellSnapshot, ProjectionStoreV2Error>,
    ProjectionStoreV2Error
  >;
  readonly getThreadShell: (
    threadId: ThreadId,
  ) => Effect.Effect<OrchestrationV2ThreadShell | null, ProjectionStoreV2Error>;
  /** Titles of the given threads that exist, archived ones included. */
  readonly getThreadLinkMetadata: (
    threadIds: ReadonlyArray<ThreadId>,
  ) => Effect.Effect<Record<ThreadId, OrchestrationV2ThreadLinkMetadata>, ProjectionStoreV2Error>;
  readonly getThreadTitles: (
    threadIds: ReadonlyArray<ThreadId>,
  ) => Effect.Effect<Record<ThreadId, string>, ProjectionStoreV2Error>;
}

/** Whole-thread reads: projections, records, snapshots and windows. */
export interface ThreadRecordReadsShape {
  readonly getThreadProjection: (
    threadId: ThreadId,
  ) => Effect.Effect<OrchestrationV2ThreadProjection, ProjectionStoreV2Error>;
  readonly getThreadRecords: <K extends ProjectionRecordField>(
    threadId: ThreadId,
    fields: ReadonlyArray<K>,
    filter?: ProjectionRecordFilter,
  ) => Effect.Effect<ProjectionRecords<K>, ProjectionStoreV2Error>;
  /** One run and node with the run's provider thread, active attempt and provider turn, read together. */
  readonly getRunProviderRecords: (
    threadId: ThreadId,
    runId: RunId,
    nodeId: NodeId,
  ) => Effect.Effect<
    ProjectionRecords<"runs" | "nodes" | "providerThreads" | "providerTurns" | "attempts">,
    ProjectionStoreV2Error
  >;
  readonly getThreadSnapshot: (threadId: ThreadId) => Effect.Effect<
    {
      readonly schemaVersion: number;
      readonly snapshotSequence: number;
      readonly projection: OrchestrationV2ThreadProjection;
    },
    ProjectionStoreV2Error
  >;
  /** Context handoffs come without `history` and `delivery`; no window reader uses them. */
  readonly getThreadSnapshotWindow: (
    threadId: ThreadId,
    options: {
      readonly rowLimit: number;
      readonly userTurnLimit?: number | undefined;
      readonly deferWork?: boolean | undefined;
      readonly anchorItemId?: TurnItemId | undefined;
    },
  ) => Effect.Effect<
    {
      readonly schemaVersion: number;
      readonly snapshotSequence: number;
      readonly projection: OrchestrationV2ThreadProjection;
    },
    ProjectionStoreV2Error
  >;
}

/** Point reads: a thread, run, message or turn item, queue state, counts and attachments. */
export interface RecordReadsShape {
  readonly getThread: (
    threadId: ThreadId,
  ) => Effect.Effect<OrchestrationV2AppThread, ProjectionStoreV2Error>;
  /** Like getThread, but a missing thread is null, so an expected miss is not an error span. */
  readonly findThread: (
    threadId: ThreadId,
  ) => Effect.Effect<OrchestrationV2AppThread | null, ProjectionStoreV2Error>;
  readonly getRunMessage: (
    threadId: ThreadId,
    runId: RunId,
  ) => Effect.Effect<OrchestrationV2ConversationMessage | undefined, ProjectionStoreV2Error>;
  readonly getRun: (
    threadId: ThreadId,
    runId: RunId,
  ) => Effect.Effect<OrchestrationV2Run | undefined, ProjectionStoreV2Error>;
  /**
   * One snapshot: the `windowSize` runs that ended last, unfinished runs, the runs of `taskIds` and
   * their wakes. `runsFloor` is set when older runs were left out; every run that ran after it is
   * in `runs`.
   */
  readonly getDelegatedChildControls: (
    threadId: ThreadId,
    input: { readonly taskIds: ReadonlyArray<NodeId>; readonly windowSize: number },
  ) => Effect.Effect<
    ProjectionRecords<"runs" | "messages" | "subagents" | "providerThreads"> & {
      readonly runsFloor: OrchestrationV2Run | undefined;
    },
    ProjectionStoreV2Error
  >;
  readonly canStartQueuedRun: (
    threadId: ThreadId,
  ) => Effect.Effect<boolean, ProjectionStoreV2Error>;
  readonly getHeldQueuedRuns: (
    threadId: ThreadId,
  ) => Effect.Effect<ReadonlyArray<OrchestrationV2Run>, ProjectionStoreV2Error>;
  readonly getMessageCount: (threadId: ThreadId) => Effect.Effect<number, ProjectionStoreV2Error>;
  /** Bytes of tool output a transcript export is sure to hold, or 0 when it can fit in `limit`. */
  readonly getTranscriptByteFloor: (
    threadId: ThreadId,
    limit: number,
  ) => Effect.Effect<number, ProjectionStoreV2Error>;
  readonly getSubagentCount: (threadId: ThreadId) => Effect.Effect<number, ProjectionStoreV2Error>;
  readonly getRunCount: (threadId: ThreadId) => Effect.Effect<number, ProjectionStoreV2Error>;
  /** Child threads of the thread's app-owned tasks, in task order, without decoding the tasks. */
  readonly listAppOwnedChildThreadIds: (
    threadId: ThreadId,
  ) => Effect.Effect<ReadonlyArray<ThreadId>, ProjectionStoreV2Error>;
  readonly hasPendingDelegatedCompletion: (
    childThreadId: ThreadId,
  ) => Effect.Effect<boolean, ProjectionStoreV2Error>;
  readonly getNextTurnItemOrdinal: (
    threadId: ThreadId,
  ) => Effect.Effect<number, ProjectionStoreV2Error>;
  readonly getTurnItem: (input: {
    readonly threadId: ThreadId;
    readonly itemId: TurnItemId;
  }) => Effect.Effect<OrchestrationV2TurnItem | null, ProjectionStoreV2Error>;
  readonly getMessagesById: (
    threadId: ThreadId,
    messageIds: ReadonlyArray<MessageId>,
  ) => Effect.Effect<
    ReadonlyMap<MessageId, OrchestrationV2ConversationMessage>,
    ProjectionStoreV2Error
  >;
  /** Files thread deletion may remove. */
  readonly getThreadAttachmentIds: (
    threadId: ThreadId,
  ) => Effect.Effect<ReadonlyArray<string>, ProjectionStoreV2Error>;
}

/**
 * What starting, steering and stopping a turn reads: provider, runtime request and checkpoint
 * contexts.
 */
export interface ControlContextReadsShape {
  readonly getTurnStartContext: (
    threadId: ThreadId,
    runId: RunId,
  ) => Effect.Effect<
    Pick<
      OrchestrationV2ThreadProjection,
      | "thread"
      | "runs"
      | "attempts"
      | "nodes"
      | "subagents"
      | "providerSessions"
      | "providerThreads"
      | "providerTurns"
      | "messages"
      | "checkpointScopes"
      | "contextHandoffs"
      | "turnItems"
    > & { readonly hasConversation: boolean },
    ProjectionStoreV2Error
  >;
  readonly getTurnStartHistory: (
    threadId: ThreadId,
    runIds?: ReadonlyArray<RunId>,
  ) => Effect.Effect<ReadonlyArray<OrchestrationV2TurnItem>, ProjectionStoreV2Error>;
  readonly getPendingNativeUserInputs: (
    threadId: ThreadId,
    providerTurnId: ProviderTurnId,
  ) => Effect.Effect<ProjectionPendingUserInputs, ProjectionStoreV2Error>;
  readonly getPlan: (
    threadId: ThreadId,
    planId: PlanId,
  ) => Effect.Effect<OrchestrationV2PlanArtifact | undefined, ProjectionStoreV2Error>;
  readonly hasUnpairedRunInterruptRequest: (
    threadId: ThreadId,
    requestId: TurnItemId,
    resultId: TurnItemId,
  ) => Effect.Effect<boolean, ProjectionStoreV2Error>;
  /** Whether Stop reached the run. Reads one index entry, however long the thread is. */
  readonly hasRunInterruptRequest: (
    threadId: ThreadId,
    runId: RunId,
  ) => Effect.Effect<boolean, ProjectionStoreV2Error>;
  readonly isNodeStored: (
    node: OrchestrationV2ExecutionNode,
  ) => Effect.Effect<boolean, ProjectionStoreV2Error>;
  readonly getRuntimeRequest: (
    threadId: ThreadId,
    requestId: RuntimeRequestId,
  ) => Effect.Effect<
    OrchestrationV2ThreadProjection["runtimeRequests"][number] | undefined,
    ProjectionStoreV2Error
  >;
  readonly getProviderControlContext: (
    threadId: ThreadId,
    target: ProjectionProviderControlTarget,
  ) => Effect.Effect<ProjectionProviderControlContext, ProjectionStoreV2Error>;
  readonly getRunningTurnContext: (
    threadId: ThreadId,
  ) => Effect.Effect<
    Pick<ProjectionProviderControlContext, "run" | "providerThread" | "providerTurn">,
    ProjectionStoreV2Error
  >;
  readonly getThreadProviderContext: (
    threadId: ThreadId,
    targetInstanceId?: ProviderInstanceId,
  ) => Effect.Effect<ProjectionThreadProviderContext, ProjectionStoreV2Error>;
  readonly getRuntimeResponseContext: (
    threadId: ThreadId,
    requestId: RuntimeRequestId,
  ) => Effect.Effect<ProjectionRuntimeResponseContext, ProjectionStoreV2Error>;
  readonly getCheckpointCaptureContext: (
    threadId: ThreadId,
    target: { readonly runId: RunId; readonly scopeId: CheckpointScopeId },
  ) => Effect.Effect<ProjectionCheckpointCaptureContext, ProjectionStoreV2Error>;
  readonly getCheckpointRollbackContext: (
    threadId: ThreadId,
    target: {
      readonly providerThreadId: ProviderThreadId;
      readonly checkpointId: CheckpointId;
      readonly scopeId: CheckpointScopeId;
    },
  ) => Effect.Effect<ProjectionCheckpointRollbackContext, ProjectionStoreV2Error>;
}

/** What recovery reads after a restart or a usage limit. */
export interface RecoveryReadsShape {
  readonly getLimitRecoveryCandidates: (options: {
    readonly now: DateTime.Utc;
    readonly autoResume: boolean;
  }) => Effect.Effect<ReadonlyArray<ProjectionLimitRecoveryCandidate>, ProjectionStoreV2Error>;
  /** Epoch ms of the next armed reset after `now`, when a waiting thread becomes a candidate. */
  readonly getLimitRecoveryWakeAt: (
    now: DateTime.Utc,
  ) => Effect.Effect<number | null, ProjectionStoreV2Error>;
  readonly getRecoveryThreadIds: (
    kind: ProjectionRecoveryKind,
  ) => Effect.Effect<ReadonlyArray<ThreadId>, ProjectionStoreV2Error>;
  readonly getUnreadableThreadIds: () => Effect.Effect<
    ReadonlyArray<ThreadId>,
    ProjectionStoreV2Error
  >;
  readonly getRuntimeRecoveryProjection: (
    threadId: ThreadId,
  ) => Effect.Effect<ProjectionRuntimeRecoveryState, ProjectionStoreV2Error>;
}

/** Transcript windows: history pages and timeline pages. */
export interface TimelineReadsShape {
  readonly getThreadHistoryPage: (
    threadId: ThreadId,
    cursor: string,
    throughEntryId?: string,
    conversationOnly?: boolean,
    workMode?: "deferred" | "work",
  ) => Effect.Effect<OrchestrationV2ThreadHistoryPage, ProjectionStoreV2Error>;
  readonly getTimelinePage: (
    threadId: ThreadId,
    options: ProjectionTimelinePageOptions,
  ) => Effect.Effect<ProjectionTimelinePage, ProjectionStoreV2Error>;
}

export interface ProjectionStoreV2Shape
  extends ProjectionWriterShape,
    ThreadShellReadsShape,
    ThreadRecordReadsShape,
    RecordReadsShape,
    ControlContextReadsShape,
    RecoveryReadsShape,
    TimelineReadsShape {}

export type ProjectionWindow = Parameters<ProjectionStoreV2Shape["getThreadSnapshotWindow"]>[1];

export class ProjectionStoreV2 extends Context.Service<ProjectionStoreV2, ProjectionStoreV2Shape>()(
  "t3/orchestration-v2/ProjectionStore/ProjectionStoreV2",
) {}

export const layer: Layer.Layer<ProjectionStoreV2, never, SqlClient.SqlClient> = Layer.effect(
  ProjectionStoreV2,
  Effect.gen(function* () {
    const projectionSql = yield* makeProjectionSql();
    const retainedWindow = makeRetainedWindow(projectionSql);
    const canonicalProjection = makeCanonicalProjection({ ...projectionSql, ...retainedWindow });
    const threadRecordReads = makeThreadRecordReads({ ...projectionSql, ...canonicalProjection });
    const recordReads = makeRecordReads({ ...projectionSql, ...threadRecordReads });
    const controlContextReads = makeControlContextReads({ ...projectionSql, ...recordReads });
    const recoveryReads = makeRecoveryReads(projectionSql);
    const timelineReads = makeTimelineReads({ ...projectionSql, ...threadRecordReads });
    const threadShellReads = makeThreadShellReads(projectionSql);
    const projectionWriter = makeProjectionWriter({ ...projectionSql, ...timelineReads });
    const {
      getRunProviderRecords,
      getThreadProjection,
      getThreadRecords,
      getThreadSnapshot,
      getThreadSnapshotWindow,
    } = threadRecordReads;
    const {
      canStartQueuedRun,
      findThread,
      getDelegatedChildControls,
      getHeldQueuedRuns,
      getMessageCount,
      getMessagesById,
      getNextTurnItemOrdinal,
      getRun,
      getRunCount,
      getRunMessage,
      getSubagentCount,
      getThread,
      getThreadAttachmentIds,
      getTranscriptByteFloor,
      getTurnItem,
      hasPendingDelegatedCompletion,
      listAppOwnedChildThreadIds,
    } = recordReads;
    const {
      getCheckpointCaptureContext,
      getCheckpointRollbackContext,
      getPendingNativeUserInputs,
      getPlan,
      getProviderControlContext,
      getRunningTurnContext,
      getRuntimeRequest,
      getRuntimeResponseContext,
      getThreadProviderContext,
      getTurnStartContext,
      getTurnStartHistory,
      hasRunInterruptRequest,
      hasUnpairedRunInterruptRequest,
      isNodeStored,
    } = controlContextReads;
    const {
      getLimitRecoveryCandidates,
      getLimitRecoveryWakeAt,
      getRecoveryThreadIds,
      getRuntimeRecoveryProjection,
      getUnreadableThreadIds,
    } = recoveryReads;
    const { getThreadHistoryPage, getTimelinePage } = timelineReads;
    const {
      countThreads,
      getShellSnapshot,
      getThreadLinkMetadata,
      getThreadShell,
      getThreadTitles,
      listActiveSubagentThreadIds,
      listActiveThreads,
      readShellSnapshot,
    } = threadShellReads;
    const { apply } = projectionWriter;

    const readOnReader =
      <Args extends ReadonlyArray<unknown>, A, E, R>(
        method: (...args: Args) => Effect.Effect<A, E, R>,
      ) =>
      (...args: Args): Effect.Effect<A, E, R> =>
        method(...args).pipe(NodeSqliteClient.readOnly);

    return {
      apply,
      getShellSnapshot: readOnReader(getShellSnapshot),
      listActiveSubagentThreadIds: readOnReader(listActiveSubagentThreadIds),
      countThreads: readOnReader(countThreads),
      listActiveThreads: readOnReader(listActiveThreads),
      readShellSnapshot: readOnReader(readShellSnapshot),
      getThreadShell: readOnReader(getThreadShell),
      getThread: readOnReader(getThread),
      findThread: readOnReader(findThread),
      getThreadTitles: readOnReader(getThreadTitles),
      getThreadLinkMetadata: readOnReader(getThreadLinkMetadata),
      getThreadProjection: readOnReader(getThreadProjection),
      getTurnStartContext: readOnReader(getTurnStartContext),
      getTurnStartHistory: readOnReader(getTurnStartHistory),
      getRuntimeRecoveryProjection: readOnReader(getRuntimeRecoveryProjection),
      getRunningTurnContext: readOnReader(getRunningTurnContext),
      getThreadProviderContext: readOnReader(getThreadProviderContext),
      getRuntimeResponseContext: readOnReader(getRuntimeResponseContext),
      getCheckpointCaptureContext: readOnReader(getCheckpointCaptureContext),
      getCheckpointRollbackContext: readOnReader(getCheckpointRollbackContext),
      getRunMessage: readOnReader(getRunMessage),
      getDelegatedChildControls: readOnReader(getDelegatedChildControls),
      getRun: readOnReader(getRun),
      canStartQueuedRun: readOnReader(canStartQueuedRun),
      getHeldQueuedRuns: readOnReader(getHeldQueuedRuns),
      getPendingNativeUserInputs: readOnReader(getPendingNativeUserInputs),
      hasUnpairedRunInterruptRequest: readOnReader(hasUnpairedRunInterruptRequest),
      hasRunInterruptRequest: readOnReader(hasRunInterruptRequest),
      getRunProviderRecords: readOnReader(getRunProviderRecords),
      isNodeStored: readOnReader(isNodeStored),
      getMessageCount: readOnReader(getMessageCount),
      getTranscriptByteFloor: readOnReader(getTranscriptByteFloor),
      getSubagentCount: readOnReader(getSubagentCount),
      getRunCount: readOnReader(getRunCount),
      listAppOwnedChildThreadIds: readOnReader(listAppOwnedChildThreadIds),
      hasPendingDelegatedCompletion: readOnReader(hasPendingDelegatedCompletion),
      getNextTurnItemOrdinal: readOnReader(getNextTurnItemOrdinal),
      getTurnItem: readOnReader(getTurnItem),
      getMessagesById: readOnReader(getMessagesById),
      getThreadRecords: (threadId, fields, filter) =>
        getThreadRecords(threadId, fields, filter).pipe(NodeSqliteClient.readOnly),
      getRuntimeRequest: readOnReader(getRuntimeRequest),
      getPlan: readOnReader(getPlan),
      getProviderControlContext: readOnReader(getProviderControlContext),
      getLimitRecoveryCandidates: readOnReader(getLimitRecoveryCandidates),
      getLimitRecoveryWakeAt: readOnReader(getLimitRecoveryWakeAt),
      getRecoveryThreadIds: readOnReader(getRecoveryThreadIds),
      getUnreadableThreadIds: readOnReader(getUnreadableThreadIds),
      getThreadSnapshot: readOnReader(getThreadSnapshot),
      getThreadSnapshotWindow: readOnReader(getThreadSnapshotWindow),
      getTimelinePage: readOnReader(getTimelinePage),
      getThreadHistoryPage: readOnReader(getThreadHistoryPage),
      getThreadAttachmentIds: readOnReader(getThreadAttachmentIds),
    } satisfies ProjectionStoreV2Shape;
  }),
);
