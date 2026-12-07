import type { TurnItem } from "@mp-lb/simplkode-contracts";
import { modelSwitchSince } from "../../providerSessions/modelSwitch.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type {
  QueuedHandoffPlan,
  QueuedProviderPlan,
  QueuedRunStartTarget,
} from "./queuedRunStartTypes.ts";

/** Building a starting queued run's user message item and, after a handoff, its handoff item. */
export const makeBuildQueuedTurnItems = (ctx: OrchestratorContext) => {
  const { idAllocator } = ctx;
  const buildQueuedTurnItems = (
    {
      threadId,
      projection,
      queuedRun,
      queuedMessage,
      ordinal,
      rootNodeId,
      legacyQueuedTurnItem,
      now,
    }: QueuedRunStartTarget,
    { freshContext, queuedProviderThread }: QueuedProviderPlan,
    { coveredRuns, handoff }: QueuedHandoffPlan,
  ) => {
    const activeHandoff = handoff;
    const userTurnItem: TurnItem = {
      ...(legacyQueuedTurnItem ?? {
        id: idAllocator.derive.userTurnItem({ messageId: queuedMessage.id }),
        threadId,
        runId: queuedRun.id,
        nodeId: rootNodeId,
        providerThreadId: queuedProviderThread.id,
        providerTurnId: null,
        nativeItemRef: null,
        parentItemId: null,
        ordinal: ordinal * 100,
        status: "completed",
        title: null,
        type: "user_message",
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
      }),
      ...(freshContext ? { freshContext: true } : {}),
      providerThreadId: queuedProviderThread.id,
      inputIntent: "queued_turn",
      status: "completed",
      startedAt: now,
      completedAt: now,
      updatedAt: now,
      ...(activeHandoff === null ? modelSwitchSince(projection, queuedRun.modelSelection) : {}),
    };
    const handoffTurnItem: TurnItem | null =
      activeHandoff === null
        ? null
        : {
            id: idAllocator.derive.runSignalTurnItem({
              runId: queuedRun.id,
              signal: `context-handoff:${activeHandoff.id}`,
            }),
            threadId,
            runId: queuedRun.id,
            nodeId: rootNodeId,
            providerThreadId: queuedProviderThread.id,
            providerTurnId: null,
            nativeItemRef: null,
            parentItemId: null,
            ordinal: ordinal * 100 - 1,
            status: "completed",
            title: handoff === null ? "Imported context" : "Provider handoff",
            startedAt: now,
            completedAt: now,
            updatedAt: now,
            type: "handoff",
            contextHandoffId: activeHandoff.id,
            fromProviderThreadIds: activeHandoff.fromProviderThreadIds,
            toProviderThreadId: activeHandoff.toProviderThreadId,
            fromProviderInstanceIds: Array.from(
              new Set(coveredRuns.map((run) => run.providerInstanceId)),
            ),
            toProviderInstanceId: queuedRun.providerInstanceId,
            fromModelSelections: Array.from(
              new Map(
                coveredRuns.map((run) => [
                  `${run.modelSelection.instanceId}\0${run.modelSelection.model}`,
                  run.modelSelection,
                ]),
              ).values(),
            ),
            toModel: queuedRun.modelSelection.model,
            strategy: activeHandoff.strategy,
            summary: activeHandoff.summaryText,
          };
    return { userTurnItem, handoffTurnItem };
  };
  return { buildQueuedTurnItems };
};
