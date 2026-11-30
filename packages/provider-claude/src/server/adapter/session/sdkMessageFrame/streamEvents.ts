import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { SDKPartialAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import { type ClaudeMessageUsage, mergeClaudeStreamUsage } from "../../tokenUsage.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** The root agent's stream events: context usage, and streamed thinking and text blocks. */
export const makeClaudeSdkFrameStreamEvents = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    assistantDeltas,
    emitContextUsage,
    ensureReasoningBlock,
    reasoningDeltas,
    resolveItemOrdinal,
  } = ctx;
  const applyStreamEvent = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKPartialAssistantMessage,
  ) {
    const event = message.event;
    const reasoning = context.reasoning;
    if (event.type === "message_start") {
      reasoning.messageId = event.message.id;
      reasoning.streamBlocks.clear();
      context.assistant.streamBlocks.clear();
      const usage: ClaudeMessageUsage = event.message.usage ?? {};
      context.streamUsage = { messageId: event.message.id, usage };
      yield* emitContextUsage(context, usage, true);
    } else if (event.type === "message_delta") {
      const usage: typeof event.usage | null | undefined = event.usage;
      const stream = context.streamUsage;
      if (stream?.usage && usage != null) {
        stream.usage = mergeClaudeStreamUsage(stream.usage, usage);
        yield* emitContextUsage(context, stream.usage);
      }
    } else if (
      event.type === "content_block_start" &&
      event.content_block.type === "thinking" &&
      reasoning.messageId !== null
    ) {
      const index = reasoning.nextBlockIndex.get(reasoning.messageId) ?? 0;
      reasoning.nextBlockIndex.set(reasoning.messageId, index + 1);
      const itemId = `${reasoning.messageId}:thinking:${index}`;
      reasoning.streamBlocks.set(event.index, itemId);
      yield* ensureReasoningBlock(context, itemId);
      yield* reasoningDeltas.append({
        turnId: context.nativeTurnId,
        itemId,
        delta: event.content_block.thinking,
      });
    } else if (
      event.type === "content_block_delta" &&
      event.delta.type === "thinking_delta"
    ) {
      const itemId = reasoning.streamBlocks.get(event.index);
      if (itemId !== undefined) {
        yield* reasoningDeltas.append({
          turnId: context.nativeTurnId,
          itemId,
          delta: event.delta.thinking,
        });
      }
    } else if (
      event.type === "content_block_start" &&
      event.content_block.type === "text" &&
      reasoning.messageId !== null
    ) {
      const assistant = context.assistant;
      const index = assistant.nextBlockIndex.get(reasoning.messageId) ?? 0;
      assistant.nextBlockIndex.set(reasoning.messageId, index + 1);
      const itemId = `${reasoning.messageId}:text:${index}`;
      assistant.streamBlocks.set(event.index, itemId);
      assistant.lastReply = null;
      assistant.streamItems.set(itemId, {
        startedAt: yield* DateTime.now,
        status: "completed",
        text: null,
      });
      yield* resolveItemOrdinal(context, itemId);
      yield* assistantDeltas.append({
        turnId: context.nativeTurnId,
        itemId,
        delta: event.content_block.text,
      });
    } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
      const itemId = context.assistant.streamBlocks.get(event.index);
      if (itemId !== undefined) {
        yield* assistantDeltas.append({
          turnId: context.nativeTurnId,
          itemId,
          delta: event.delta.text,
        });
      }
    } else if (event.type === "content_block_stop") {
      const itemId = reasoning.streamBlocks.get(event.index);
      if (itemId !== undefined) {
        yield* reasoningDeltas.complete({
          turnId: context.nativeTurnId,
          itemId,
          emitEmpty: false,
        });
        reasoning.streamBlocks.delete(event.index);
      }
      const textItemId = context.assistant.streamBlocks.get(event.index);
      const textItem =
        textItemId === undefined
          ? undefined
          : context.assistant.streamItems.get(textItemId);
      if (textItemId !== undefined && textItem !== undefined) {
        textItem.text = yield* assistantDeltas.complete({
          turnId: context.nativeTurnId,
          itemId: textItemId,
          emitEmpty: false,
        });
        context.assistant.streamBlocks.delete(event.index);
      }
    }
  });
  return { applyStreamEvent };
};
