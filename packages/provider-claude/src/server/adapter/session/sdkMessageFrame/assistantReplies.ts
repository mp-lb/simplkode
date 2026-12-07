import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { isCompactionCommandMessage } from "@mp-lb/simplkode-contracts";
import { isClaudeGoalAcknowledgement } from "../../goals.ts";
import { assistantTextFromSdkMessage, normalizeClaudeResultText } from "../../messages.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import { parentToolUseIdFromSdkMessage } from "../../toolResults.ts";
import type { ClaudeAssistantSnapshot } from "./assistantSnapshots.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Assistant replies: a subagent's thinking and text, and the root agent's reply. */
export const makeClaudeSdkFrameAssistantReplies = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    emitAssistantTextArtifacts,
    emitSubagentConversationMessage,
    emitSubagentThinking,
    resolveSubagentByToolUseId,
    subagentProjectionTarget,
  } = ctx;
  /** Returns true when the frame is fully handled: it carried a reply, or text that is not one. */
  const applyAssistantReply = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
    snapshot: ClaudeAssistantSnapshot,
  ) {
    const { unstreamedSnapshotText, streamedSnapshotReply } = snapshot;
    const assistantParentToolUseId = parentToolUseIdFromSdkMessage(message);
    if (message.type === "assistant" && assistantParentToolUseId !== null) {
      const thinking = message.message.content.flatMap((block) =>
        block.type === "thinking" && block.thinking.trim().length > 0 ? [block.thinking] : [],
      );
      const subagent =
        thinking.length === 0
          ? undefined
          : yield* resolveSubagentByToolUseId(context, assistantParentToolUseId);
      if (subagent !== undefined) {
        yield* emitSubagentThinking(
          subagentProjectionTarget(subagent),
          message,
          yield* DateTime.now,
        );
      }
    }
    const assistantText = assistantTextFromSdkMessage(message);
    if (message.type === "assistant" && assistantParentToolUseId === null) {
      context.assistant.lastReply = streamedSnapshotReply;
    }
    if (
      assistantText !== null &&
      assistantText.text.length > 0 &&
      assistantParentToolUseId !== null
    ) {
      const subagent = yield* resolveSubagentByToolUseId(context, assistantParentToolUseId);
      if (subagent === undefined) {
        return true;
      }
      const now = yield* DateTime.now;
      const nativeMessageId =
        message.type === "assistant" && typeof message.message.id === "string"
          ? message.message.id
          : null;
      subagent.lastAssistantText =
        nativeMessageId !== null && nativeMessageId === subagent.lastAssistantMessageId
          ? `${subagent.lastAssistantText ?? ""}\n${assistantText.text}`
          : assistantText.text;
      subagent.lastAssistantMessageId = nativeMessageId;
      yield* emitSubagentConversationMessage({
        nativeItemId: assistantText.nativeItemId,
        threadId: subagent.childThreadId,
        rootNodeId: subagent.childRootNodeId,
        role: "assistant",
        text: assistantText.text,
        ordinal: ++subagent.nextChildItemOrdinal,
        now,
      });
      return true;
    }
    if (isClaudeGoalAcknowledgement(message)) {
      // The CLI repeats a local command's output as the turn's result text.
      if (assistantText !== null) {
        context.assistant.noticeTexts.add(normalizeClaudeResultText(assistantText.text));
      }
      return true;
    }
    // Claude Code echoes /compact's stdout ("Not enough messages to compact.") as a
    // synthetic assistant message. The compaction item reports that outcome; it is not a
    // reply.
    if (
      message.type === "assistant" &&
      "local_command_source" in message &&
      isCompactionCommandMessage({ role: "user", ...context.input.message })
    ) {
      return true;
    }
    if (assistantText !== null && assistantText.text.length > 0) {
      const text =
        streamedSnapshotReply === null ? assistantText.text : unstreamedSnapshotText.join("");
      if (text.length === 0) return true;
      const startedAt = yield* emitAssistantTextArtifacts({
        context,
        nativeItemId: assistantText.nativeItemId,
        text,
      });
      if (startedAt !== undefined) {
        context.assistant.lastReply = {
          nativeItemId: assistantText.nativeItemId,
          text,
          startedAt,
        };
      }
      return true;
    }
    return false;
  });
  return { applyAssistantReply };
};
