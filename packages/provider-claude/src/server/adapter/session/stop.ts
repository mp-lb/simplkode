import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { CLAUDE_PROVIDER, CLAUDE_STOP_CONFIRM_TIMEOUT_MS } from "../constants.ts";
import type { ClaudeSessionInput } from "../adapterContext.ts";
import type { ClaudeSessionState } from "./state.ts";
import type { ClaudeSessionBackgroundTasks } from "./backgroundTasks.ts";
import type { ClaudeSessionSubagents } from "./subagents.ts";
import type { ClaudeSessionTurns } from "./turns.ts";

/** Interrupting a turn, closing a live query and closing the session. */
export const makeClaudeSessionStop = (
  ctx: ClaudeSessionInput
    & ClaudeSessionState
    & ClaudeSessionBackgroundTasks
    & ClaudeSessionSubagents
    & ClaudeSessionTurns,
) => {
  const {
    activeTurn,
    clearWakeStateForNativeThread,
    clearedNativeSessions,
    endSubagentCallsOfClosedQuery,
    endSubagentsOfReplacedQuery,
    finalizeActiveTurnAfterQueryExit,
    input,
    interruptedTurns,
    queryContext,
    queryRunner,
    resetBackgroundTaskStateForNativeThreadProcess,
  } = ctx;
  const interruptTurn = Effect.fn("ClaudeAdapterV2.interruptTurn")(
    function* (turnInput: ProviderAdapter.ProviderAdapterV2InterruptInput) {
      const existing = yield* Ref.get(queryContext);
      const currentTurn = yield* Ref.get(activeTurn);
      const nativeThreadId = turnInput.providerThread.nativeThreadRef?.nativeId ?? null;
      if (currentTurn === null && turnInput.requestRuntimeRestart === true) {
        if (nativeThreadId === null) return;
        if (existing === null || existing.nativeThreadId !== nativeThreadId) {
          yield* clearWakeStateForNativeThread(nativeThreadId);
          yield* resetBackgroundTaskStateForNativeThreadProcess(nativeThreadId, {
            status: "idle",
          });
          return;
        }
        yield* closeLiveQueryForNativeThread(nativeThreadId);
        const current = yield* Ref.get(queryContext);
        if (current === null || current.query === existing.query) {
          yield* clearWakeStateForNativeThread(nativeThreadId);
          yield* resetBackgroundTaskStateForNativeThreadProcess(nativeThreadId, {
            status: "idle",
          });
        }
        return;
      }
      if (existing === null) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: `Claude provider thread ${turnInput.providerThread.id} has no live query.`,
        });
      }
      if (currentTurn?.providerTurnId !== turnInput.providerTurnId) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver: CLAUDE_PROVIDER,
          detail: `Claude provider turn ${turnInput.providerTurnId} is not the active turn.`,
        });
      }
      yield* Ref.update(interruptedTurns, (current) => {
        const next = new Set(current);
        next.add(turnInput.providerTurnId);
        return next;
      });
      if (!(yield* Deferred.isDone(existing.closed))) {
        yield* existing.query.interrupt.pipe(
          Effect.timeoutOption("10 seconds"),
          // Teardown can close the CLI between the check and the write.
          Effect.catch((error) =>
            Deferred.isDone(existing.closed).pipe(
              Effect.flatMap((closed) => (closed ? Effect.void : Effect.fail(error))),
            ),
          ),
        );
        yield* existing.query.close.pipe(Effect.ignore);
      }
      const closed = yield* Deferred.await(existing.closed).pipe(
        Effect.timeoutOption(CLAUDE_STOP_CONFIRM_TIMEOUT_MS),
      );
      if (Option.isSome(closed)) {
        return;
      }
      // The turn stays open: the CLI may still be working, and the user decides
      // whether to Force stop it.
      yield* Effect.logWarning("orchestration-v2.claude-query-interrupt-timeout", {
        providerSessionId: input.providerSessionId,
        providerThreadId: turnInput.providerThread.id,
        providerTurnId: turnInput.providerTurnId,
      });
      return yield* new ProviderAdapter.ProviderAdapterInterruptTimeoutError({
        driver: CLAUDE_PROVIDER,
        providerThreadId: turnInput.providerThread.id,
        providerTurnId: turnInput.providerTurnId,
        timeoutMs: CLAUDE_STOP_CONFIRM_TIMEOUT_MS,
      });
    },
    (effect, turnInput) =>
      effect.pipe(
        Effect.mapError((cause) =>
          cause._tag === "ProviderAdapterInterruptTimeoutError"
            ? cause
            : new ProviderAdapter.ProviderAdapterInterruptError({
                driver: CLAUDE_PROVIDER,
                providerThreadId: turnInput.providerThread.id,
                providerTurnId: turnInput.providerTurnId,
                cause,
              }),
        ),
      ),
  );
  const closeSession = Effect.fnUntraced(function* () {
    const existing = yield* Ref.get(queryContext);
    if (existing !== null) {
      // Marked first so a concurrent Stop skips or tolerates writes to the closing CLI;
      // the scope interrupts the stream fiber, so it may never mark its query closed.
      yield* Deferred.succeed(existing.closed, undefined);
      yield* existing.query.close.pipe(Effect.ignore);
    }
    yield* Effect.yieldNow;
    yield* queryRunner.assertComplete.pipe(
      Effect.catchCause((cause) =>
        Effect.logWarning("orchestration-v2.claude-query-runner-incomplete", {
          providerSessionId: input.providerSessionId,
          cause,
        }),
      ),
    );
  });
  const closeLiveQueryForNativeThread = Effect.fnUntraced(function* (nativeThreadId: string) {
    const existing = yield* Ref.get(queryContext);
    if (
      existing === null ||
      (existing.nativeThreadId !== nativeThreadId &&
        clearedNativeSessions.get(existing.nativeThreadId) !== nativeThreadId)
    ) {
      return;
    }

    existing.stopping = true;
    yield* existing.query.close.pipe(Effect.ignore);
    const closed = yield* Deferred.await(existing.closed).pipe(
      Effect.timeoutOption("10 seconds"),
    );
    if (Option.isSome(closed)) {
      return;
    }

    yield* Effect.logWarning("orchestration-v2.claude-query-close-timeout-before-fork", {
      providerSessionId: input.providerSessionId,
      nativeThreadId,
    });
    const ownedLiveQuery = yield* Ref.modify(queryContext, (current) =>
      current?.query === existing.query ? [true, null] : [false, current],
    );
    if (ownedLiveQuery) {
      yield* finalizeActiveTurnAfterQueryExit(existing);
      yield* endSubagentCallsOfClosedQuery(existing.nativeThreadId, "interrupted");
    } else {
      yield* endSubagentsOfReplacedQuery(existing);
    }
    yield* Deferred.succeed(existing.closed, undefined);
  });
  return { interruptTurn, closeSession, closeLiveQueryForNativeThread };
};

export type ClaudeSessionStop = ReturnType<typeof makeClaudeSessionStop>;
