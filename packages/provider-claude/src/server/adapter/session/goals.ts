import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import { CLAUDE_PROVIDER } from "../constants.ts";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import { nextClaudeGoal, providerGoalsEqual } from "../goals.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";

/** Tracking the thread's /goal from Claude's goal messages. */
export const makeClaudeSessionGoals = (ctx: ClaudeSessionState & ClaudeSessionEvents) => {
  const {
    emitProviderEvent,
    goalCheckedTurns,
    goalsByNativeThread,
    lastProviderThreadByNativeThread,
    rememberProviderThread,
  } = ctx;
  const trackClaudeGoal = Effect.fnUntraced(function* (input: {
    readonly nativeThreadId: string;
    readonly context: ActiveClaudeTurnContext;
    readonly message: SDKMessage;
  }) {
    const current = goalsByNativeThread.get(input.nativeThreadId) ?? null;
    if (
      current?.status === "active" &&
      input.message.type === "assistant" &&
      input.message.parent_tool_use_id === null &&
      input.message.message.model !== "<synthetic>"
    ) {
      goalCheckedTurns.add(input.context.providerTurnId);
    }
    const next = nextClaudeGoal(current, input.message);
    if (next === undefined || providerGoalsEqual(current, next)) return;
    goalsByNativeThread.set(input.nativeThreadId, next);
    const providerThread = (yield* Ref.get(lastProviderThreadByNativeThread)).get(
      input.nativeThreadId,
    );
    if (providerThread === undefined) return;
    const updated = { ...providerThread, goal: next, updatedAt: yield* DateTime.now };
    yield* rememberProviderThread(updated);
    yield* emitProviderEvent({
      type: "provider_thread.updated",
      driver: CLAUDE_PROVIDER,
      providerThread: updated,
    });
  });
  return { trackClaudeGoal };
};

export type ClaudeSessionGoals = ReturnType<typeof makeClaudeSessionGoals>;
