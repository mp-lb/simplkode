import type * as DateTime from "effect/DateTime";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type { OrchestrationV2ProviderFailure } from "@mp-lb/simplcode-contracts";
import {
  makeProviderFailure,
  PROVIDER_RETRY_BUDGET_MS,
} from "@mp-lb/simplcode-provider-core/server/failure";
import { CLAUDE_STOP_CONFIRM_TIMEOUT_MS } from "../constants.ts";
import type { ActiveClaudeTurnContext } from "../sessionState.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionSubagents } from "./subagents.ts";
import type { ClaudeSessionTurns } from "./turns.ts";
import type { ClaudeSessionStop } from "./stop.ts";

/** Failing stalled turns, expired retries and requests nobody answered. */
export const makeClaudeSessionWatchdogs = (
  ctx: ClaudeSessionState & ClaudeSessionSubagents & ClaudeSessionTurns & ClaudeSessionStop,
) => {
  const {
    activeTurn,
    endSubagentCallsOfClosedQuery,
    finalizeActiveTurnAfterQueryExit,
    interruptTurn,
    interruptedTurns,
    providerRetries,
    queryContext,
  } = ctx;
  // A hung request can take many minutes per attempt, so the budget spans the
  // whole retry window rather than counting attempts.
  const failExpiredProviderRetry = Effect.fn("ClaudeAdapterV2.failExpiredProviderRetry")(
    function* (context: ActiveClaudeTurnContext, startedAt: DateTime.Utc) {
      const isCurrentRetry = Effect.gen(function* () {
        const retry = (yield* Ref.get(providerRetries)).get(context.providerTurnId);
        return retry?.startedAt === startedAt && (yield* Ref.get(activeTurn)) === context
          ? retry
          : undefined;
      });
      const retry = yield* isCurrentRetry;
      if (retry === undefined) return;
      yield* failStalledTurn(
        context,
        { ...retry.failure, retryable: false },
        Effect.map(isCurrentRetry, (current) => current !== undefined),
      );
    },
  );
  // Partial messages are on, so a started prompt or a sent request streams within seconds.
  // A gateway can hold the request open without ever letting the CLI time out and retry.
  const failUnansweredRequest = Effect.fn("ClaudeAdapterV2.failUnansweredRequest")(function* (
    context: ActiveClaudeTurnContext,
    since: DateTime.Utc,
  ) {
    const isUnanswered = Effect.map(
      Ref.get(activeTurn),
      (active) => active === context && context.unansweredRequestSince === since,
    );
    if (!(yield* isUnanswered)) return;
    yield* failStalledTurn(
      context,
      makeProviderFailure({
        class: "transport_error",
        code: "claude_request_unanswered",
        message: `Claude sent nothing for ${PROVIDER_RETRY_BUDGET_MS / 60_000} minutes. The API or a gateway in front of it is not responding.`,
        retryable: false,
      }),
      // Once the stop is sent, a frame clearing the silence must not skip forced settlement.
      Effect.map(Ref.get(activeTurn), (active) => active === context),
    );
  });
  const failStalledTurn = Effect.fn("ClaudeAdapterV2.failStalledTurn")(function* (
    context: ActiveClaudeTurnContext,
    failure: OrchestrationV2ProviderFailure,
    stillStalled: Effect.Effect<boolean>,
  ) {
    // A user Stop already in flight keeps its interrupted outcome.
    if ((yield* Ref.get(interruptedTurns)).has(context.providerTurnId)) return;
    context.retryBudgetFailure = failure;
    const liveQuery = yield* Ref.get(queryContext);
    yield* interruptTurn({
      providerThread: context.input.providerThread,
      providerTurnId: context.providerTurnId,
    }).pipe(
      Effect.timeoutOption(CLAUDE_STOP_CONFIRM_TIMEOUT_MS),
      Effect.catch((cause) =>
        Effect.logWarning("orchestration-v2.claude-retry-budget-stop-failed", { cause }),
      ),
    );
    if (liveQuery === null || !(yield* stillStalled)) return;
    // The CLI did not confirm the stop; settle the turn without it.
    const ownedLiveQuery = yield* Ref.modify(queryContext, (current) =>
      current?.query === liveQuery.query ? [true, null] : [false, current],
    );
    if (!ownedLiveQuery) return;
    liveQuery.stopping = true;
    yield* liveQuery.query.close.pipe(
      Effect.timeoutOption(CLAUDE_STOP_CONFIRM_TIMEOUT_MS),
      Effect.ignore,
    );
    yield* finalizeActiveTurnAfterQueryExit(liveQuery);
    yield* endSubagentCallsOfClosedQuery(liveQuery.nativeThreadId, "interrupted");
    yield* Deferred.succeed(liveQuery.closed, undefined);
  });
  return { failExpiredProviderRetry, failUnansweredRequest, failStalledTurn };
};

export type ClaudeSessionWatchdogs = ReturnType<typeof makeClaudeSessionWatchdogs>;
