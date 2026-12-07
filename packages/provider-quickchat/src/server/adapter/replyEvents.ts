import type * as DateTime from "effect/DateTime";
import { derive } from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import type { ProviderAdapterEvent } from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ReplyTurn } from "./ReplyTurn.ts";

/** How far the reply has got: still arriving, or ended one of three ways. */
export type ReplyStatus = "running" | "completed" | "interrupted" | "failed";

/** The reply's position among the turn's items; a failure row comes after it. */
export const replyOrdinal = (turn: ReplyTurn) =>
  turn.input.providerTurnOrdinal * 100 + 1;

/**
 * The reply's text so far as the engine records an assistant message: its
 * node, its message and its turn item, the way a harness's plain text reply
 * arrives, so the feed shows it as one.
 */
export const replyEvents = (
  turn: ReplyTurn,
  text: string,
  status: ReplyStatus,
  now: DateTime.Utc,
): ReadonlyArray<ProviderAdapterEvent> => {
  const { driver, input, nativeItemId } = turn;
  const ended = status !== "running";
  const nodeId = derive.nodeFromProviderItem({ driver, nativeItemId });
  const messageId = derive.messageFromProviderItem({ driver, nativeItemId });

  const nativeItemRef = {
    driver,
    nativeId: nativeItemId,
    strength: "weak" as const,
  };

  return [
    {
      type: "node.updated",
      driver,
      node: {
        id: nodeId,
        threadId: input.threadId,
        runId: input.runId,
        parentNodeId: input.rootNodeId,
        rootNodeId: input.rootNodeId,
        kind: "assistant_message",
        status,
        countsForRun: false,
        providerThreadId: input.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef,
        runtimeRequestId: null,
        checkpointScopeId: null,
        startedAt: turn.startedAt,
        completedAt: ended ? now : null,
      },
    },
    {
      type: "message.updated",
      driver,
      message: {
        createdBy: "agent",
        creationSource: "provider",
        id: messageId,
        threadId: input.threadId,
        runId: input.runId,
        nodeId,
        role: "assistant",
        text,
        attachments: [],
        streaming: !ended,
        createdAt: turn.startedAt,
        updatedAt: now,
      },
    },
    {
      type: "turn_item.updated",
      driver,
      turnItem: {
        id: derive.turnItemFromProviderItem({ driver, nativeItemId }),
        threadId: input.threadId,
        runId: input.runId,
        nodeId,
        providerThreadId: input.providerThread.id,
        providerTurnId: turn.providerTurnId,
        nativeItemRef,
        parentItemId: null,
        ordinal: replyOrdinal(turn),
        status,
        title: null,
        startedAt: turn.startedAt,
        completedAt: ended ? now : null,
        updatedAt: now,
        type: "assistant_message",
        messageId,
        text,
        streaming: !ended,
      },
    },
  ];
};
