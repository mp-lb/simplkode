import * as Effect from "effect/Effect";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import {
  isClaudeProviderContinuationTurn,
  isClaudeTaskNotificationOriginResult,
} from "../../turnRouting.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Results of native turns a task notification started inside a user turn. */
export const makeClaudeSdkFrameTaskNotificationResults = (
  ctx: ClaudeSessionSdkMessageFrameContext,
) => {
  const { clearWakeReports } = ctx;
  /** Returns true when the result was dropped: the notification's native turn did nothing. */
  const dropTaskNotificationResult = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    if (
      isClaudeTaskNotificationOriginResult(message) &&
      !isClaudeProviderContinuationTurn(context.input) &&
      message.num_turns === 0
    ) {
      yield* Effect.logDebug("provider.claude-task-notification-result-dropped", {
        providerTurnId: context.providerTurnId,
        num_turns: message.num_turns,
        stop_reason: message.stop_reason,
        terminal_reason: message.terminal_reason,
        uuid: message.uuid,
        session_id: message.session_id,
        createdBy: context.input.message.createdBy,
        creationSource: context.input.message.creationSource,
      });
      return true;
    }

    if (
      isClaudeTaskNotificationOriginResult(message) &&
      !isClaudeProviderContinuationTurn(context.input)
    ) {
      yield* clearWakeReports(liveQuery.nativeThreadId);
      yield* Effect.logInfo("provider.claude-task-notification-result-accepted", {
        providerTurnId: context.providerTurnId,
        num_turns: message.num_turns,
        stop_reason: message.stop_reason,
        terminal_reason: message.terminal_reason,
        uuid: message.uuid,
        session_id: message.session_id,
        createdBy: context.input.message.createdBy,
        creationSource: context.input.message.creationSource,
      });
    }
    return false;
  });
  return { dropTaskNotificationResult };
};
