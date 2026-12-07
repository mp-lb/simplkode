import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import type { ActiveClaudeTurnContext, ClaudeLiveQueryContext } from "../../sessionState.ts";
import { claudeFocusRequestedPanePlugin } from "../../tasks.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** Failing the turn when a Claude Code mod waits for input in a terminal pane simplkode cannot show. */
export const makeClaudeSdkFrameModPanes = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const { activeTurn, finalizeActiveTurn } = ctx;
  /** Returns true when the frame stopped the turn and the query. */
  const failOnFocusedModPane = Effect.fnUntraced(function* (
    liveQuery: ClaudeLiveQueryContext,
    context: ActiveClaudeTurnContext,
    message: SDKMessage,
  ) {
    const focusedPlugin = claudeFocusRequestedPanePlugin(message);
    if (focusedPlugin !== null && context === (yield* Ref.get(activeTurn))) {
      yield* Effect.logWarning("provider.claude-mod-pane-focus-unsupported", {
        providerTurnId: context.providerTurnId,
        plugin: focusedPlugin,
      });
      liveQuery.stopping = true;
      yield* finalizeActiveTurn({
        context,
        status: "failed",
        completedAt: yield* DateTime.now,
        failure: makeProviderFailure({
          class: "provider_error",
          code: "claude_mod_ui_unsupported",
          message: `The Claude Code mod "${focusedPlugin}" is waiting for input in its terminal pane, which simplkode cannot show. Disable the mod for sessions run from simplkode, or run the task in the Claude Code terminal.`,
        }),
      });
      // Closing ends the CLI process and abandons the held tool call
      // without answering it. Not interrupt: the held CLI may never ack it.
      yield* liveQuery.query.close.pipe(Effect.ignore);
      return true;
    }
    return false;
  });
  return { failOnFocusedModPane };
};
