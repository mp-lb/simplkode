import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { normalizeClaudeResultText, resultTextFromSdkMessage } from "../../messages.ts";
import type { ActiveClaudeTurnContext } from "../../sessionState.ts";
import { terminalStatusFromResult } from "../../turnResults.ts";

/** Keeps a result's text as the turn's reply when the turn showed no other reply. */
export const recordClaudeFallbackResultText = (
  context: ActiveClaudeTurnContext,
  message: SDKMessage,
) => {
  const resultText =
    message.type === "result" &&
    ((message.subtype === "success" && message.is_error) ||
      terminalStatusFromResult(message) === "failed")
      ? null
      : resultTextFromSdkMessage(message);
  if (
    // A /compact's result text reports the compaction ("Not enough messages to
    // compact."), which its compaction item already carries; it is not a reply.
    !(
      message.type === "result" &&
      message.subtype === "success" &&
      message.local_command === "compact"
    ) &&
    context.assistant.emittedNativeItemIds.size === 0 &&
    context.assistant.fallbackText.length === 0 &&
    resultText !== null &&
    resultText.text.length > 0 &&
    !context.assistant.noticeTexts.has(resultText.text) &&
    !context.assistant.noticeTexts.has(normalizeClaudeResultText(resultText.text))
  ) {
    context.assistant.fallbackText = resultText.text;
    context.assistant.fallbackNativeItemId = resultText.nativeItemId;
  }
};
