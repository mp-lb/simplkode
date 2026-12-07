import type {
  CheckpointScope,
  ConversationMessage,
  ExecutionNode,
  ModelSelection,
  NodeId,
  ProviderThreadId,
  Run,
  RunAttempt,
  RunAttemptId,
  RunId,
  ThreadProjection,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import type * as DateTime from "effect/DateTime";
import type * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import { modelSwitchSince } from "../../providerSessions/modelSwitch.ts";
import { wakeWorkStartedAt } from "../runHelpers.ts";
import type { DispatchPlan, MessageDispatchCommand, NewRunRecords } from "./types.ts";

/** Builds a run that starts now on the thread's provider: its records and user turn item. */
export const buildStartedRunRecords = (input: {
  readonly command: MessageDispatchCommand;
  readonly projection: ThreadProjection;
  readonly plan: DispatchPlan;
  readonly followsThreadSelection: boolean;
  readonly modelSelection: ModelSelection;
  readonly runId: RunId;
  readonly ordinal: number;
  readonly attemptId: RunAttemptId;
  readonly rootNodeId: NodeId;
  readonly providerThreadId: ProviderThreadId;
  readonly checkpointScope: CheckpointScope;
  readonly derive: IdAllocator.IdAllocator["Service"]["derive"];
  readonly turnItemOrdinal: number;
  readonly continuedTaskId: Run["delegatedTaskId"];
  readonly now: DateTime.Utc;
}): NewRunRecords & { readonly turnItem: TurnItem } => {
  const {
    command,
    projection,
    followsThreadSelection,
    modelSelection,
    runId,
    ordinal,
    attemptId,
    rootNodeId,
    providerThreadId,
    checkpointScope,
    continuedTaskId,
    now,
  } = input;
  const { delegatedCompletion, dispatchText, freshContext, notification } = input.plan;
  const run: Run = {
    id: runId,
    threadId: command.threadId,
    ordinal,
    providerInstanceId: modelSelection.instanceId,
    modelSelection,
    providerThreadId,
    userMessageId: command.messageId,
    rootNodeId,
    activeAttemptId: attemptId,
    status: "starting",
    queuePosition: null,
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
    ...wakeWorkStartedAt(projection, command),
    ...(freshContext ? { freshContext: true } : {}),
  };
  const attempt: RunAttempt = {
    id: attemptId,
    runId,
    attemptOrdinal: 1,
    rootNodeId,
    providerInstanceId: modelSelection.instanceId,
    providerThreadId,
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
    providerThreadId,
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
  const turnItem: TurnItem = {
    createdBy: command.createdBy,
    creationSource: command.creationSource,
    ...(command.scheduledTaskId === undefined
      ? {}
      : { scheduledTaskId: command.scheduledTaskId }),
    ...(command.senderThreadId === undefined ? {} : { senderThreadId: command.senderThreadId }),
    ...(command.idleCompaction === undefined ? {} : { idleCompaction: command.idleCompaction }),
    id: input.derive.userTurnItem({ messageId: command.messageId }),
    threadId: command.threadId,
    runId,
    nodeId: rootNodeId,
    providerThreadId,
    providerTurnId: null,
    nativeItemRef: null,
    parentItemId: null,
    ordinal: input.turnItemOrdinal,
    status: "completed",
    title: null,
    startedAt: now,
    completedAt: now,
    updatedAt: now,
    type: "user_message",
    messageId: command.messageId,
    inputIntent: "turn_start",
    text: dispatchText,
    attachments: command.attachments,
    ...(freshContext ? { freshContext: true } : {}),
    ...(run.contextHandoffId === null ? modelSwitchSince(projection, modelSelection) : {}),
  };
  return { run, attempt, rootNode, message, turnItem };
};
