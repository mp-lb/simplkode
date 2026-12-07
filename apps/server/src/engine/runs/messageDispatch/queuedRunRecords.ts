import type {
  CheckpointScope,
  ConversationMessage,
  ExecutionNode,
  ModelSelection,
  NodeId,
  ProviderThread,
  Run,
  RunAttempt,
  RunAttemptId,
  RunId,
} from "@mp-lb/simplkode-contracts";
import type * as DateTime from "effect/DateTime";
import type {
  DispatchPlan,
  MessageDispatchCommand,
  NewRunRecords,
  RunPlacement,
} from "./types.ts";

/** Builds the queued run, its attempt, root node and user message. */
export const buildQueuedRunRecords = (input: {
  readonly command: MessageDispatchCommand;
  readonly plan: DispatchPlan;
  readonly placement: RunPlacement;
  readonly modelSelection: ModelSelection;
  readonly runId: RunId;
  readonly ordinal: number;
  readonly attemptId: RunAttemptId;
  readonly rootNodeId: NodeId;
  readonly queuedProviderThread: ProviderThread;
  readonly checkpointScope: CheckpointScope;
  readonly queueHeld: boolean;
  readonly queuePosition: number;
  readonly continuedTaskId: Run["delegatedTaskId"];
  readonly now: DateTime.Utc;
}): NewRunRecords => {
  const {
    command,
    modelSelection,
    runId,
    ordinal,
    attemptId,
    rootNodeId,
    queuedProviderThread,
    checkpointScope,
    continuedTaskId,
    now,
  } = input;
  const { delegatedCompletion, dispatchText, freshContext, notification, steerWhenReadyRunId } =
    input.plan;
  const { followsThreadSelection } = input.placement;
  const run: Run = {
    id: runId,
    threadId: command.threadId,
    ordinal,
    providerInstanceId: modelSelection.instanceId,
    modelSelection,
    providerThreadId: queuedProviderThread.id,
    userMessageId: command.messageId,
    rootNodeId,
    activeAttemptId: attemptId,
    status: "queued",
    ...(command.explicitQueue === true ? { explicitQueue: true as const } : {}),
    ...(steerWhenReadyRunId === undefined ? {} : { steerWhenReadyRunId }),
    ...(input.queueHeld ? { queueHeld: true } : {}),
    queuePosition: input.queuePosition,
    requestedAt: now,
    startedAt: null,
    completedAt: null,
    checkpointId: null,
    contextHandoffId: null,
    ...(command.restartContinuationOfRunId === undefined
      ? {}
      : { restartContinuationOfRunId: command.restartContinuationOfRunId }),
    ...(command.manualContinuationOfRunId === undefined
      ? {}
      : { manualContinuationOfRunId: command.manualContinuationOfRunId }),
    ...(command.usageLimitContinuationOfRunId === undefined
      ? {}
      : { usageLimitContinuationOfRunId: command.usageLimitContinuationOfRunId }),
    ...(continuedTaskId === undefined ? {} : { delegatedTaskId: continuedTaskId }),
    ...(freshContext ? { freshContext: true } : {}),
  };
  const attempt: RunAttempt = {
    id: attemptId,
    runId,
    attemptOrdinal: 1,
    rootNodeId,
    providerInstanceId: modelSelection.instanceId,
    providerThreadId: queuedProviderThread.id,
    providerTurnId: null,
    reason: "initial",
    status: "pending",
    startedAt: null,
    completedAt: null,
  };
  const rootNode: ExecutionNode = {
    id: rootNodeId,
    threadId: command.threadId,
    runId,
    parentNodeId: null,
    rootNodeId,
    kind: "root_turn",
    status: "pending",
    countsForRun: true,
    providerThreadId: queuedProviderThread.id,
    providerTurnId: null,
    nativeItemRef: null,
    runtimeRequestId: null,
    checkpointScopeId: checkpointScope?.id ?? null,
    startedAt: null,
    completedAt: null,
  };
  const message: ConversationMessage = {
    createdBy: command.createdBy,
    creationSource: command.creationSource,
    ...(command.scheduledTaskId === undefined
      ? {}
      : { scheduledTaskId: command.scheduledTaskId }),
    ...(command.senderThreadId === undefined ? {} : { senderThreadId: command.senderThreadId }),
    ...(command.idleCompaction === undefined ? {} : { idleCompaction: command.idleCompaction }),
    ...(followsThreadSelection ? { followsThreadSelection: true as const } : {}),
    id: command.messageId,
    threadId: command.threadId,
    runId,
    nodeId: rootNodeId,
    role: "user",
    text: dispatchText,
    attachments: command.attachments,
    streaming: false,
    createdAt: now,
    updatedAt: now,
    ...(delegatedCompletion === undefined ? {} : { delegatedCompletion }),
    ...(notification === undefined ? {} : { notification }),
  };
  return { run, attempt, rootNode, message };
};
