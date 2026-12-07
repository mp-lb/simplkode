import * as Effect from "effect/Effect";
import type {
  ConversationMessage,
  ExecutionNode,
  ModelSwitch,
  ProviderInstanceId,
  ProviderThread,
  ProviderTurn,
  Run,
  TurnItem,
} from "@mp-lb/simplkode-contracts";
import { notificationTurnItem } from "@mp-lb/simplkode-provider-core/server/notification";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { SteerState } from "./steerIntoRunTypes.ts";

/** Emitting a steer's user message and its turn item, on the running turn or its restart. */
export const makeAppendSteeringMessage = (ctx: OrchestratorContext) => {
  const { idAllocator, nextTurnItemOrdinal, notificationTasks } = ctx;
  const appendSteeringMessage = Effect.fn("Orchestrator.appendSteeringMessage")(
    function* (
      { input, now, emitEvent }: Pick<SteerState, "input" | "now" | "emitEvent">,
      messageInput: {
        readonly runId: Run["id"];
        readonly nodeId: ExecutionNode["id"];
        readonly providerTurnId: ProviderTurn["id"] | null;
        readonly providerThreadId: ProviderThread["id"];
        readonly providerInstanceId: ProviderInstanceId;
        readonly modelSwitch?: ModelSwitch | undefined;
        readonly ordinal?: number;
      },
    ) {
      const message: ConversationMessage = {
        createdBy: input.createdBy,
        creationSource: input.creationSource,
        ...(input.delegatedCompletion === undefined
          ? {}
          : { delegatedCompletion: input.delegatedCompletion }),
        ...(input.notification === undefined ? {} : { notification: input.notification }),
        ...(input.scheduledTaskId === undefined
          ? {}
          : { scheduledTaskId: input.scheduledTaskId }),
        ...(input.senderThreadId === undefined ? {} : { senderThreadId: input.senderThreadId }),
        ...(input.idleCompaction === undefined ? {} : { idleCompaction: input.idleCompaction }),
        id: input.messageId,
        threadId: input.command.threadId,
        runId: messageInput.runId,
        nodeId: messageInput.nodeId,
        role: "user",
        text: input.text,
        attachments: input.attachments,
        streaming: false,
        createdAt: now,
        updatedAt: now,
      };
      const turnItem: TurnItem = {
        createdBy: input.createdBy,
        creationSource: input.creationSource,
        ...(input.scheduledTaskId === undefined
          ? {}
          : { scheduledTaskId: input.scheduledTaskId }),
        ...(input.senderThreadId === undefined ? {} : { senderThreadId: input.senderThreadId }),
        ...(input.idleCompaction === undefined ? {} : { idleCompaction: input.idleCompaction }),
        id: idAllocator.derive.userTurnItem({ messageId: input.messageId }),
        threadId: input.command.threadId,
        runId: messageInput.runId,
        nodeId: messageInput.nodeId,
        providerThreadId: messageInput.providerThreadId,
        providerTurnId: messageInput.providerTurnId,
        nativeItemRef: null,
        parentItemId: null,
        ordinal: messageInput.ordinal ?? (yield* nextTurnItemOrdinal(input.projection)),
        status: "completed",
        title: null,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
        type: "user_message",
        messageId: input.messageId,
        inputIntent:
          input.command.type === "queued-message.promote-to-steer"
            ? "promoted_queued_to_steer"
            : "steer",
        text: input.text,
        attachments: input.attachments,
        ...(messageInput.modelSwitch === undefined
          ? {}
          : { modelSwitch: messageInput.modelSwitch }),
      };
      yield* emitEvent({
        type: "message.updated",
        threadId: input.command.threadId,
        runId: messageInput.runId,
        nodeId: messageInput.nodeId,
        providerInstanceId: messageInput.providerInstanceId,
        occurredAt: now,
        payload: message,
      });
      yield* emitEvent({
        type: "turn-item.updated",
        threadId: input.command.threadId,
        runId: messageInput.runId,
        nodeId: messageInput.nodeId,
        providerInstanceId: messageInput.providerInstanceId,
        occurredAt: now,
        payload: notificationTurnItem(
          turnItem,
          message,
          yield* notificationTasks(input.command.threadId, message, input.projection.subagents),
        ),
      });
    },
  );
  return { appendSteeringMessage };
};

export type AppendSteeringMessage = ReturnType<typeof makeAppendSteeringMessage>;
