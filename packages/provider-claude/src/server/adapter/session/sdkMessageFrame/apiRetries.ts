import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { SDKAPIRetryMessage } from "@anthropic-ai/claude-agent-sdk";
import type { ProviderRetry } from "@mp-lb/simplcode-contracts";
import {
  makeProviderRetryTurnItem,
  PROVIDER_RETRY_BUDGET_MS,
} from "@mp-lb/simplcode-provider-core/server/failure";
import { CLAUDE_PROVIDER } from "../../constants.ts";
import type { ActiveClaudeProviderRetry, ActiveClaudeTurnContext } from "../../sessionState.ts";
import { providerFailureFromApiRetry } from "../../turnResults.ts";
import type { ClaudeSessionSdkMessageFrameContext } from "./context.ts";

/** API retries: the retry item, its state, and failing the turn once the retry budget runs out. */
export const makeClaudeSdkFrameApiRetries = (ctx: ClaudeSessionSdkMessageFrameContext) => {
  const {
    emitProviderEvent,
    failExpiredProviderRetry,
    providerRetries,
    resolveItemOrdinal,
    sessionScope,
  } = ctx;
  const applyApiRetry = Effect.fnUntraced(function* (
    context: ActiveClaudeTurnContext,
    message: SDKAPIRetryMessage,
  ) {
    const updatedAt = yield* DateTime.now;
    const previous = (yield* Ref.get(providerRetries)).get(context.providerTurnId);
    const retry: ProviderRetry = {
      attempt: Math.max(1, Math.trunc(message.attempt)),
      maxAttempts: Math.max(1, Math.trunc(message.max_retries)),
      retryDelayMs: Math.max(0, Math.trunc(message.retry_delay_ms)),
    };
    const failure = providerFailureFromApiRetry(message);
    const itemOrdinal =
      previous?.itemOrdinal ??
      (yield* resolveItemOrdinal(context, `terminal-failure:${context.providerTurnId}`));
    const state: ActiveClaudeProviderRetry = {
      retry,
      failure,
      startedAt: previous?.startedAt ?? updatedAt,
      itemOrdinal,
    };
    yield* Ref.update(providerRetries, (current) => {
      const updated = new Map(current);
      updated.set(context.providerTurnId, state);
      return updated;
    });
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
        itemOrdinal,
        failure,
        retry,
        status: "running",
        startedAt: state.startedAt,
        updatedAt,
      }),
    });
    if (previous === undefined) {
      yield* failExpiredProviderRetry(context, state.startedAt).pipe(
        Effect.delay(PROVIDER_RETRY_BUDGET_MS),
        Effect.forkIn(sessionScope),
      );
    }
  });
  return { applyApiRetry };
};
