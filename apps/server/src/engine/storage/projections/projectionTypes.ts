import * as Schema from "effect/Schema";
import {
  CheckpointId,
  MessageId,
  NodeId,
  type AppThread,
  type Checkpoint,
  type CheckpointScope,
  type ConversationMessage,
  type ExecutionNode,
  type ProjectedTurnItem,
  type ProviderThread,
  type ProviderTurn,
  type Run,
  RunAttemptJson as RunAttemptJsonSchema,
  type RuntimeRequest,
  type ThreadProjection,
  type ThreadShell,
  type TurnItem,
  type ProviderThreadId,
  type ProviderTurnId,
  type RunAttemptId,
  RunId,
  RuntimeRequestId,
  ThreadId,
  TurnItemId,
} from "@mp-lb/simplcode-contracts";

export type ProjectionRecoveryKind =
  | "queued-runs"
  | "runtime"
  | "restart-continuations"
  | "subagent-results"
  | "delegated-completions"
  | "unread-steers";

export type ProjectionLimitRecoveryCandidate = Pick<
  ThreadShell,
  | "id"
  | "status"
  | "lastErrorClass"
  | "latestRunId"
  | "usageLimitResetAt"
  | "archivedAt"
  | "pendingRuntimeRequest"
  | "latestRunCompletedAt"
  | "updatedAt"
  | "limitRecovery"
>;

export interface ProjectionCheckpointCaptureContext {
  readonly run: Run | undefined;
  readonly rootNode: ExecutionNode | undefined;
  readonly scope: CheckpointScope | undefined;
  readonly providerThread: ProviderThread | undefined;
  /**
   * Ordinals a runless baseline must not overwrite: ready snapshots, and missing checkpoints pinning
   * a run. Without file snapshots that run link is what rewind uses. Stale rows are rebaselined.
   */
  readonly preservedCheckpointOrdinals: ReadonlyArray<number>;
}

const RollbackTargetAttempts = Schema.Array(
  RunAttemptJsonSchema.mapFields(({ id, providerTurnId }) => ({
    id,
    providerTurnId,
  })),
);

export const decodeRollbackTargetAttempts = Schema.decodeUnknownEffect(RollbackTargetAttempts);

export interface ProjectionCheckpointRollbackContext {
  readonly thread: AppThread;
  readonly providerThread: ProviderThread | undefined;
  readonly providerSession: ThreadProjection["providerSessions"][number] | undefined;
  readonly checkpoint: Checkpoint | undefined;
  readonly scope: CheckpointScope | undefined;
  readonly targetAttempt: (typeof RollbackTargetAttempts.Type)[number] | undefined;
  readonly providerTurns: ReadonlyArray<ProviderTurn>;
  readonly rolledBackAttemptIds: ReadonlyArray<RunAttemptId>;
  readonly runsToRollback: ReadonlyArray<Run>;
  readonly rootNodes: ReadonlyArray<ExecutionNode>;
  /** Ready checkpoints of the target scope and of repository scopes that the rollback discards. */
  readonly staleCheckpoints: ReadonlyArray<Checkpoint>;
}

export interface ProjectionProviderControlContext {
  readonly providerThread: ThreadProjection["providerThreads"][number] | undefined;
  readonly providerTurn: ProviderTurn | undefined;
  readonly attempt: ThreadProjection["attempts"][number] | undefined;
  readonly message: ConversationMessage | undefined;
  readonly run: Run | undefined;
}

export interface ProjectionProviderControlTarget {
  readonly providerThreadId: ProviderThreadId;
  readonly providerTurnId: ProviderTurnId;
  readonly attemptId?: RunAttemptId;
  readonly messageId?: MessageId;
}

export type ProjectionRuntimeRecoveryState = Pick<
  ThreadProjection,
  | "thread"
  | "runs"
  | "attempts"
  | "nodes"
  | "subagents"
  | "providerSessions"
  | "providerThreads"
  | "providerTurns"
  | "runtimeRequests"
  | "messages"
  | "turnItems"
>;

export type ProjectionPendingUserInputs = Pick<
  ThreadProjection,
  "runtimeRequests" | "nodes" | "turnItems"
>;

export type ProjectionThreadProviderContext = Pick<
  ThreadProjection,
  "thread" | "providerSessions" | "providerThreads"
>;

export interface ProjectionRuntimeResponseContext {
  readonly request: ThreadProjection["runtimeRequests"][number] | undefined;
  readonly node: ThreadProjection["nodes"][number] | undefined;
  readonly item: ThreadProjection["turnItems"][number] | undefined;
  readonly session: ThreadProjection["providerSessions"][number] | undefined;
}

export const PROMPT_NARROWING_BLOCKING_FILTERS = [
  "runIds",
  "runStatuses",
  "latestRunLimit",
  "turnItemRunId",
  "turnItemRunIds",
  "turnItemNodeIds",
  "turnItemRequestIds",
  "turnItemStatuses",
] as const satisfies ReadonlyArray<keyof ProjectionRecordFilter>;

export interface ProjectionRecordFilter {
  readonly providerThreadIds?: ReadonlyArray<ProviderThreadId>;
  readonly providerTurnIds?: ReadonlyArray<ProviderTurnId>;
  readonly providerTurnAttemptIds?: ReadonlyArray<RunAttemptId>;
  readonly attemptIds?: ReadonlyArray<RunAttemptId>;
  readonly checkpointIds?: ReadonlyArray<CheckpointId>;
  readonly messageRoles?: ReadonlyArray<ConversationMessage["role"]>;
  readonly monitorNotificationsOnly?: boolean;
  /** User messages that are monitor notifications or delegated-completion wakes, through their partial index. */
  readonly delegatedTaskMessagesOnly?: true;
  readonly turnItemRunId?: RunId;
  readonly messageIds?: ReadonlyArray<MessageId>;
  readonly messageRunIds?: ReadonlyArray<RunId>;
  readonly turnItemRunIds?: ReadonlyArray<RunId | null>;
  readonly turnItemNodeIds?: ReadonlyArray<NodeId>;
  readonly runIds?: ReadonlyArray<RunId>;
  /** Without `includeLatestRun`, reads through a status index and sorts the matches, so keep it to statuses few runs hold. */
  readonly runStatuses?: ReadonlyArray<Run["status"]>;
  /** Keeps the thread's highest-ordinal run even when `runStatuses` excludes it. */
  readonly includeLatestRun?: true;
  /** The thread's N highest-ordinal runs, plus any run `runStatuses` matches. Ignores `includeLatestRun`. */
  readonly latestRunLimit?: number;
  /** Keeps the run `latestExecutedRun` picks even when `runStatuses` excludes it. Ignores `includeLatestRun`. */
  readonly includeLatestExecutedRun?: true;
  readonly providerTurnThreadIds?: ReadonlyArray<ProviderThreadId>;
  /** Only the provider turn whose token usage was updated last. */
  readonly latestProviderTurnUsageOnly?: true;
  readonly runtimeRequestStatuses?: ReadonlyArray<RuntimeRequest["status"]>;
  readonly subagentIds?: ReadonlyArray<NodeId>;
  readonly subagentRunIds?: ReadonlyArray<RunId>;
  readonly subagentChildThreadIds?: ReadonlyArray<ThreadId>;
  readonly nodeIds?: ReadonlyArray<NodeId>;
  readonly turnItemRequestIds?: ReadonlyArray<RuntimeRequestId>;
  readonly turnItemTypes?: ReadonlyArray<TurnItem["type"]>;
  readonly turnItemStatuses?: ReadonlyArray<TurnItem["status"]>;
  readonly omitSettledLeafNodes?: boolean;
  /**
   * Skips ended subagents whose completion was acknowledged, delivered or disposed, unless their
   * run is active or `except` names them.
   */
  readonly omitSettledSubagents?: true | { readonly except: ReadonlyArray<NodeId> };
  /**
   * Also skips the provider thread of each subagent that `omitSettledSubagents: true` skips, and
   * with `omitSettledLeafNodes` its node. A provider thread that shares a provider session with
   * the thread stays.
   */
  readonly omitSettledSubagentRecords?: boolean;
  /**
   * For a compacted thread, reads attempts, nodes, messages and provider turns of the recent runs
   * and the runs named here. Turn items are the failed errors of every run and the prompts of the
   * recent, fresh-context and model-switch runs. `turnItemTypes` does not apply. A read without `runs`, or with a run or turn-item
   * filter, keeps its filtered items. Runs stay whole.
   */
  readonly sinceLastCompaction?: {
    readonly keepRunIds: ReadonlyArray<RunId>;
    /** Keeps the run that already holds this message, for a message that is sent again. */
    readonly keepMessageId: MessageId;
  };
}

export type ProjectionRecordField = Exclude<
  keyof ThreadProjection,
  "thread" | "updatedAt" | "visibleTurnItems"
>;

export type ProjectionRecords<K extends ProjectionRecordField> = Pick<
  ThreadProjection,
  "thread" | K
>;

/**
 * A page holds the oldest matches after `afterPosition`, or with `beforePosition`,
 * the newest matches before it. `itemId` ignores both bounds.
 */
export interface ProjectionTimelinePageOptions {
  readonly afterPosition?: number;
  readonly beforePosition?: number;
  readonly itemId?: TurnItemId;
  readonly attachmentId?: string;
  readonly view?: "messages" | "activity";
  readonly limit: number;
}

export interface ProjectionTimelinePage {
  readonly items: ReadonlyArray<ProjectedTurnItem>;
  readonly totalItems: number;
  /** Matches exist after the page. */
  readonly hasMore: boolean;
  /** Matches exist before the page. */
  readonly hasEarlier: boolean;
}

export interface ShellSnapshotOptions {
  readonly location?: "active" | "archive";
  /**
   * Only the threads sharing this thread's `lineage.rootThreadId`: the root and its subagent tree.
   * The thread may be deleted.
   */
  readonly familyOf?: ThreadId;
  readonly threadIds?: ReadonlyArray<ThreadId>;
}

/** What thread listings filter and order an active thread by, without building its shell. */
export type ActiveThreadListEntry = Pick<
  ThreadShell,
  | "id"
  | "title"
  | "lineage"
  | "updatedAt"
>;
