import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKPromptSuggestionMessage } from "@anthropic-ai/claude-agent-sdk";
import { CLAUDE_PROVIDER } from "../../constants.ts";
import type { ClaudeLiveQueryContext } from "../../sessionState.ts";
import { isClaudeProviderContinuationTurn } from "../../turnRouting.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Offering Claude's suggested next prompt for the turn that just completed. */
export const makeClaudeSdkFramePromptSuggestions = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { activeTurn, emitProviderEvent, settledTurnByNativeThread } = ctx;
  const offerPromptSuggestion = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    message: SDKPromptSuggestionMessage,
  ) {
    // Arrives after `result`; offer it only while the completed turn is still the latest.
    // A continuation can settle from buffered frames first, so its suggestion may be a user turn's.
    const settled = settledTurnByNativeThread.get(liveQuery.nativeThreadId);
    const text = message.suggestion.trim();
    if (
      settled !== undefined &&
      !isClaudeProviderContinuationTurn(settled.input) &&
      text.length > 0 &&
      (yield* Ref.get(activeTurn)) === null
    ) {
      yield* emitProviderEvent({
        type: "prompt_suggestion.updated",
        driver: CLAUDE_PROVIDER,
        threadId: settled.input.threadId,
        runId: settled.input.runId,
        text,
      });
    }
  });
  return { offerPromptSuggestion };
};
