import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import { makeProviderRetryTurnItem } from "@mp-lb/simplcode-provider-core/server/failure";
import { CLAUDE_PROVIDER } from "../constants.ts";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionEvents } from "./events.ts";

/** Settling provider retries and clearing watches on unanswered requests. */
export const makeClaudeSessionRetries = (ctx: ClaudeSessionState & ClaudeSessionEvents) => {
  const { emitProviderEvent, providerRetries } = ctx;
  // Claude has no recovered frame; the next assistant message proves recovery.
  // Runs on every model output frame and is almost always a no-op; only a pending retry gets a span.
  const completeProviderRetry = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    updatedAt: DateTime.Utc,
  ) {
    const providerRetry = yield* Ref.modify(providerRetries, (current) => {
      const retry = current.get(context.providerTurnId);
      if (retry === undefined) {
        return [undefined, current] as const;
      }
      const updated = new Map(current);
      updated.delete(context.providerTurnId);
      return [retry, updated] as const;
    });
    if (providerRetry === undefined) {
      return;
    }
    yield* emitProviderEvent({
      type: "turn_item.updated",
      driver: CLAUDE_PROVIDER,
      turnItem: makeProviderRetryTurnItem({
        driver: CLAUDE_PROVIDER,
        threadId: context.input.threadId,
        runId: context.input.runId,
        nodeId: context.input.rootNodeId,
        providerThreadId: context.input.providerThread.id,
        providerTurnId: context.providerTurnId,
        itemOrdinal: providerRetry.itemOrdinal,
        failure: providerRetry.failure,
        retry: providerRetry.retry,
        status: "completed",
        startedAt: providerRetry.startedAt,
        updatedAt,
      }),
    }).pipe(Effect.withSpan("ClaudeAdapterV2.completeProviderRetry"));
  });
  const clearUnansweredRequestWatch = (context: ActiveClaudeTurnContext) => {
    const watch = context.unansweredRequestWatch;
    context.unansweredRequestWatch = undefined;
    return watch === undefined ? Effect.void : Fiber.interrupt(watch);
  };
  return { completeProviderRetry, clearUnansweredRequestWatch };
};

export type ClaudeSessionRetries = ReturnType<typeof makeClaudeSessionRetries>;
