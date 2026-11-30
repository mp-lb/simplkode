import * as Effect from "effect/Effect";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { CLAUDE_PROVIDER } from "../../constants.ts";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import { normalizeClaudeSessionTitle } from "../../threads.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Native session titles: the title Claude reports, and applying it once /rename succeeds. */
export const makeClaudeSdkFrameSessionTitles = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { appliedSessionTitles, emitProviderEvent } = ctx;
  const applySessionTitle = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    if (
      message.type === "system" &&
      (message.subtype as string) === "session_title_changed" &&
      "title" in message &&
      typeof message.title === "string"
    ) {
      context.nativeSessionTitle = normalizeClaudeSessionTitle(message.title);
    }

    if (
      message.type === "result" &&
      message.subtype === "success" &&
      !message.is_error &&
      message.local_command === "rename" &&
      context.nativeSessionTitle !== null
    ) {
      const title = context.nativeSessionTitle;
      context.nativeSessionTitle = null;
      // The native session already has this title; the next turn must not send it back.
      appliedSessionTitles.set(liveQuery.nativeThreadId, title);
      if (title !== context.input.appThread.title) {
        yield* emitProviderEvent({
          type: "app_thread.created",
          driver: CLAUDE_PROVIDER,
          appThread: { ...context.input.appThread, title },
        });
      }
    }
  });
  return { applySessionTitle };
};
