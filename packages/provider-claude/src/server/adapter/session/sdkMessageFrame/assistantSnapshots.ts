import * as Effect from "effect/Effect";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { claudeWritesUpdatesAsThinking } from "../../messages.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** What an assistant snapshot left for its reply: text the stream missed, and the streamed reply. */
export interface ClaudeAssistantSnapshot {
  readonly unstreamedSnapshotText: ReadonlyArray<string>;
  readonly streamedSnapshotReply: NonNullable<
    ActiveClaudeTurnContext["assistant"]["lastReply"]
  > | null;
}

/** Completing the root agent's streamed text and thinking blocks from an assistant snapshot. */
export const makeClaudeSdkFrameAssistantSnapshots = (
  ctx: ClaudeSessionSdkMessageFrameContext,
) => {
  const { assistantDeltas, emitAssistantTextArtifacts, ensureReasoningBlock, reasoningDeltas } =
    ctx;
  const applyAssistantSnapshot = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    // Snapshot text the stream did not deliver, once any of it streamed.
    const unstreamedSnapshotText: Array<string> = [];
    let streamedSnapshotReply: NonNullable<
      ActiveClaudeTurnContext["assistant"]["lastReply"]
    > | null = null;
    if (
      message.type === "assistant" &&
      !message.parent_tool_use_id &&
      !context.reasoning.snapshots.has(message.uuid)
    ) {
      context.reasoning.snapshots.add(message.uuid);
      // The SDK snapshots each completed block; count thinking blocks separately to preserve streamed ids.
      for (const block of message.message.content) {
        if (block.type === "text") {
          const assistant = context.assistant;
          const index = assistant.snapshotBlockIndex.get(message.message.id) ?? 0;
          assistant.snapshotBlockIndex.set(message.message.id, index + 1);
          const itemId = `${message.message.id}:text:${index}`;
          const streamed = assistant.streamItems.get(itemId);
          if (streamed === undefined) {
            unstreamedSnapshotText.push(block.text);
          } else {
            const text =
              streamed.text !== null && (!block.text || block.text === streamed.text)
                ? streamed.text
                : yield* assistantDeltas.complete({
                    turnId: context.nativeTurnId,
                    itemId,
                    ...(block.text ? { finalText: block.text } : {}),
                    emitEmpty: false,
                  });
            streamed.text = text;
            if (text.length > 0) {
              streamedSnapshotReply = {
                nativeItemId: itemId,
                text,
                startedAt: streamed.startedAt,
              };
            }
          }
        }
        if (block.type !== "thinking") {
          const update = context.reasoning.lastThinking;
          context.reasoning.lastThinking = null;
          if (
            block.type === "tool_use" &&
            update !== null &&
            update.text.trim() !== "" &&
            update.messageId === message.message.id &&
            update.followsThinking &&
            claudeWritesUpdatesAsThinking(message.message.model)
          ) {
            yield* emitAssistantTextArtifacts({
              context,
              nativeItemId: update.itemId,
              text: update.text,
            });
          }
          continue;
        }
        const index = context.reasoning.snapshotBlockIndex.get(message.message.id) ?? 0;
        context.reasoning.snapshotBlockIndex.set(message.message.id, index + 1);
        const itemId = `${message.message.id}:thinking:${index}`;
        yield* ensureReasoningBlock(context, itemId);
        const finalText = block.thinking || context.reasoning.blocks.get(itemId)?.text;
        const completedText = yield* reasoningDeltas.complete({
          turnId: context.nativeTurnId,
          itemId,
          ...(finalText ? { finalText } : {}),
          emitEmpty: false,
        });
        const previous = context.reasoning.lastThinking;
        // Empty thinking from default display still precedes a pre-tool update.
        context.reasoning.lastThinking = {
          messageId: message.message.id,
          itemId,
          text: completedText,
          followsThinking: previous !== null && previous.messageId === message.message.id,
        };
      }
      // A repeated snapshot frame must not re-emit streamed text under its uuid.
      if (streamedSnapshotReply !== null && unstreamedSnapshotText.join("").length === 0) {
        context.assistant.emittedNativeItemIds.add(message.uuid);
      }
    }
    const snapshot: ClaudeAssistantSnapshot = { unstreamedSnapshotText, streamedSnapshotReply };
    return snapshot;
  });
  return { applyAssistantSnapshot };
};
