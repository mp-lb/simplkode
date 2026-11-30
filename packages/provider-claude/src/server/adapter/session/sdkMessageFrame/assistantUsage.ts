import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import { claudeMessageInputTokens, optionalClaudeUsageTokenCount } from "../../tokenUsage.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** A live assistant message ends any API retry, and the root agent's reports its context usage. */
export const makeClaudeSdkFrameAssistantUsage = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { completeProviderRetry, emitContextUsage } = ctx;
  const recordAssistantUsage = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKAssistantMessage,
  ) {
    if (message.message.model !== "<synthetic>") {
      const now = yield* DateTime.now;
      yield* completeProviderRetry(context, now);
    }
    // CLI-generated <synthetic> frames report zero usage, not context usage.
    if (
      message.parent_tool_use_id === null &&
      message.message.usage != null &&
      message.message.model !== "<synthetic>"
    ) {
      const snapshotUsage = message.message.usage;
      const stream = context.streamUsage;
      if (stream === null || stream.messageId !== message.message.id) {
        context.streamUsage = { messageId: message.message.id, usage: snapshotUsage };
        yield* emitContextUsage(context, snapshotUsage);
      } else if (
        stream.usage !== null &&
        claudeMessageInputTokens(stream.usage) <= 0 &&
        claudeMessageInputTokens(snapshotUsage) > 0
      ) {
        stream.usage = {
          ...snapshotUsage,
          output_tokens: Math.max(
            optionalClaudeUsageTokenCount(snapshotUsage.output_tokens) ?? 0,
            optionalClaudeUsageTokenCount(stream.usage.output_tokens) ?? 0,
          ),
        };
        yield* emitContextUsage(context, stream.usage);
      }
    }
  });
  return { recordAssistantUsage };
};
