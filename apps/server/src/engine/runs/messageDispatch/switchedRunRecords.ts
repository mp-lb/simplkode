import type {
  CheckpointScope,
  ContextHandoff,
  ConversationMessage,
  ExecutionNode,
  ModelSelection,
  NodeId,
  ProviderThread,
  Run,
  RunAttempt,
  RunAttemptId,
  RunId,
  ThreadProjection,
  TurnItem,
} from "@mp-lb/simplcode-contracts";
import type * as DateTime from "effect/DateTime";
import type * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import { modelSwitchSince } from "../../providerSessions/modelSwitch.ts";
import { wakeWorkStartedAt } from "../runHelpers.ts";
import type { DispatchPlan, MessageDispatchCommand, NewRunRecords } from "./types.ts";

/**
 * Builds a run that starts now on another provider: its records, user turn item and, when the
 * provider is handed context, the handoff's turn item.
 */
export const buildSwitchedRunRecords = (input: {
  readonly command: MessageDispatchCommand;
  readonly projection: ThreadProjection;
  readonly plan: DispatchPlan;
  readonly modelSelection: ModelSelection;
  readonly runId: RunId;
  readonly ordinal: number;
  readonly attemptId: RunAttemptId;
  readonly rootNodeId: NodeId;
  readonly providerThread: ProviderThread;
  readonly checkpointScope: CheckpointScope;
  readonly providerSwitchHandoff: ContextHandoff | null;
  readonly providerSwitchCoveredRuns: ReadonlyArray<Run>;
  readonly derive: IdAllocator.IdAllocator["Service"]["derive"];
  readonly continuedTaskId: Run["delegatedTaskId"];
  readonly now: DateTime.Utc;
}): NewRunRecords & {
  readonly turnItem: TurnItem;
  readonly handoffTurnItem: TurnItem | null;
} => {
  const {
    command,
    projection,
    modelSelection,
    runId,
    ordinal,
    attemptId,
    rootNodeId,
    providerThread,
    checkpointScope,
    providerSwitchHandoff,
    providerSwitchCoveredRuns,
    continuedTaskId,
    now,
  } = input;
  const { delegatedCompletion, dispatchText, notification } = input.plan;
  const run: Run = {
    id: runId,
    threadId: command.threadId,
    ordinal,
    providerInstanceId: modelSelection.instanceId,
    modelSelection,
    providerThreadId: providerThread.id,
    userMessageId: command.messageId,
    rootNodeId,
    activeAttemptId: attemptId,
    status: "starting",
    queuePosition: null,
    requestedAt: now,
    startedAt: null,
    completedAt: null,
    checkpointId: null,
    contextHandoffId: providerSwitchHandoff?.id ?? null,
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
  };
  const attempt: RunAttempt = {
    id: attemptId,
    runId,
    attemptOrdinal: 1,
    rootNodeId,
    providerInstanceId: modelSelection.instanceId,
    providerThreadId: providerThread.id,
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
    providerThreadId: providerThread.id,
    providerTurnId: null,
    nativeItemRef: null,
    runtimeRequestId: null,
    checkpointScopeId: checkpointScope.id,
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
    providerThreadId: providerThread.id,
    providerTurnId: null,
    nativeItemRef: null,
    parentItemId: null,
    ordinal: ordinal * 100,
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
    ...(run.contextHandoffId === null ? modelSwitchSince(projection, modelSelection) : {}),
  };
  const activeHandoff = providerSwitchHandoff;
  const handoffSourceRuns = providerSwitchCoveredRuns;
  const handoffFromModelSelections = Array.from(
    new Map(
      handoffSourceRuns.map((run) => [
        `${run.modelSelection.instanceId}\0${run.modelSelection.model}`,
        run.modelSelection,
      ]),
    ).values(),
  );
  const handoffTurnItem: TurnItem | null =
    activeHandoff === null
      ? null
      : {
          id: input.derive.runSignalTurnItem({
            runId,
            signal: `context-handoff:${activeHandoff.id}`,
          }),
          threadId: command.threadId,
          runId,
          nodeId: rootNodeId,
          providerThreadId: providerThread.id,
          providerTurnId: null,
          nativeItemRef: null,
          parentItemId: null,
          ordinal: ordinal * 100 - 1,
          status: "completed",
          title: "Provider handoff",
          startedAt: now,
          completedAt: now,
          updatedAt: now,
          type: "handoff",
          contextHandoffId: activeHandoff.id,
          fromProviderThreadIds: activeHandoff.fromProviderThreadIds,
          toProviderThreadId: activeHandoff.toProviderThreadId,
          fromProviderInstanceIds: Array.from(
            new Set(handoffSourceRuns.map((run) => run.providerInstanceId)),
          ),
          toProviderInstanceId: modelSelection.instanceId,
          fromModelSelections: handoffFromModelSelections,
          toModel: modelSelection.model,
          strategy: activeHandoff.strategy,
          summary: activeHandoff.summaryText,
        };
  return { run, attempt, rootNode, message, turnItem, handoffTurnItem };
};
