import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type {
  SDKInformationalMessage,
  SDKModelRefusalFallbackMessage,
} from "@anthropic-ai/claude-agent-sdk";
import { CLAUDE_PROVIDER } from "../../constants.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** CLI warnings and notices shown in the turn, such as a model refusal fallback. */
export const makeClaudeSdkFrameSystemNotices = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { emitProviderEvent, idAllocator, resolveItemOrdinal } = ctx;
  const emitSystemNotice = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKModelRefusalFallbackMessage | SDKInformationalMessage,
  ) {
    context.assistant.noticeTexts.add(message.content);
    // A Stop hook's systemMessage arrives as a passive notice after every turn.
    // Warnings and notices that prevent continuation explain a blocked turn.
    if (
      message.subtype === "informational" &&
      message.level === "notice" &&
      message.content.startsWith("Stop says: ") &&
      message.prevent_continuation !== true
    ) {
      return;
    }
    const now = yield* DateTime.now;
    const nativeItemId = message.uuid;
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: CLAUDE_PROVIDER,
      turnItem: {
        id: idAllocator.derive.turnItemFromProviderItem({
          driver: CLAUDE_PROVIDER,
          nativeItemId,
        }),
        threadId: context.input.threadId,
        runId: context.input.runId,
        nodeId: context.input.rootNodeId,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: context.providerTurnId,
        nativeItemRef: {
          driver: CLAUDE_PROVIDER,
          nativeId: nativeItemId,
          strength: "strong",
        },
        parentItemId: null,
        ordinal: yield* resolveItemOrdinal(context, nativeItemId),
        type: "system_notice",
        status: "completed",
        title: message.content,
        message: message.content,
        startedAt: now,
        completedAt: now,
        updatedAt: now,
      },
    });
  });
  return { emitSystemNotice };
};
