import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ProviderThread } from "@mp-lb/simplcode-contracts";
import { nativeSessionMissesKeptTurns } from "../turnStartFailures.ts";
import type { makeFitResumedThread } from "./fitResumedThread.ts";
import type { makeHasRejectedNativeHistory } from "./hasRejectedNativeHistory.ts";
import type { LoadFromProvider } from "./loadFromProvider.ts";
import type { LoadedProviderThread } from "./loadedProviderThread.ts";
import { makePendingWorkGuard } from "./pendingWorkGuard.ts";
import type { makePrepareRecoveryHandoff } from "./prepareRecoveryHandoff.ts";
import type { makeReplaceNativeThread } from "./replaceNativeThread.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * Loads the run's provider thread: a new one, the resumed native thread, or a fresh native session
 * holding a recovery summary when resuming can't carry the thread's context. Returns undefined
 * when the start stops.
 */
export const makeLoadProviderThread = (modules: {
  readonly loadFromProvider: LoadFromProvider;
  readonly prepareRecoveryHandoff: ReturnType<typeof makePrepareRecoveryHandoff>;
  readonly hasRejectedNativeHistory: ReturnType<typeof makeHasRejectedNativeHistory>;
  readonly fitResumedThread: ReturnType<typeof makeFitResumedThread>;
  readonly replaceNativeThread: ReturnType<typeof makeReplaceNativeThread>;
}) => {
  const {
    loadFromProvider,
    prepareRecoveryHandoff,
    hasRejectedNativeHistory,
    fitResumedThread,
    replaceNativeThread,
  } = modules;
  return Effect.fnUntraced(function* (turnStart: TurnStart) {
    const { input, projection, run, providerThread, providerSessionId, handoffs } = turnStart;
    const { session, resolvedRuntimePolicy, runControls } = turnStart;
    const { runId } = input;
    const { isCurrentAttemptInStatus } = runControls;
    const loaded = (thread: ProviderThread | undefined): LoadedProviderThread | undefined =>
      thread === undefined
        ? undefined
        : {
            providerThread: thread,
            effectiveHandoffs: handoffs,
            resumeFellBack: false,
            recoveryTurnItem: undefined,
            resumedHandoffContext: undefined,
            resumedRetryHandoff: undefined,
          };
    const recoveryHandoff = yield* Effect.cached(prepareRecoveryHandoff(turnStart));
    if (providerThread.nativeThreadRef === null) {
      // Pass the stored provider row for adoption; adapter-minted duplicates make activeProviderThreadId flap.
      return loaded(
        yield* loadFromProvider(
          turnStart,
          session.ensureThread({
            threadId: projection.thread.id,
            title: projection.thread.title,
            modelSelection: run.modelSelection,
            runtimePolicy: resolvedRuntimePolicy,
            providerSessionId,
            existingProviderThread: providerThread,
          }),
        ),
      );
    }
    const uncertainDelivery = projection.contextHandoffs.some(
      (handoff) =>
        handoff.toProviderThreadId === providerThread.id &&
        handoff.delivery?.nativeThreadId === providerThread.nativeThreadRef?.nativeId &&
        handoff.delivery?.status === "pending",
    );
    const rejectedHistory = yield* hasRejectedNativeHistory(turnStart);
    const pendingWork = makePendingWorkGuard(turnStart, loadFromProvider);
    const { hasPendingWork, failForPendingWork } = pendingWork;
    if (rejectedHistory && (yield* hasPendingWork(providerThread))) {
      return loaded(yield* failForPendingWork);
    }
    // A provider that cannot truncate rolls back into a fresh native session holding none of the kept turns.
    const nativeSessionLacksKeptTurns =
      !session.providerSession.capabilities.checkpointing.providerCanRollbackConversation &&
      nativeSessionMissesKeptTurns(projection, providerThread, run);
    const resumed = yield* Effect.result(
      uncertainDelivery || nativeSessionLacksKeptTurns || rejectedHistory
        ? Effect.fail(
            new ProviderAdapter.ProviderAdapterTurnStartError({
              driver: session.driver,
              threadId: projection.thread.id,
              providerThreadId: providerThread.id,
              runId,
              cause: uncertainDelivery
                ? "Uncertain native history injection"
                : nativeSessionLacksKeptTurns
                  ? "Native session holds none of the kept conversation"
                  : "Rejected native history",
            }),
          )
        : session.resumeThread({
            providerThread,
            threadId: projection.thread.id,
            modelSelection: run.modelSelection,
            runtimePolicy: resolvedRuntimePolicy,
          }),
    );
    if (resumed._tag === "Success") {
      const fitted = yield* fitResumedThread(
        turnStart,
        resumed.success,
        recoveryHandoff,
        pendingWork,
      );
      if (fitted.type === "done") return fitted.value;
    }
    if (!(yield* isCurrentAttemptInStatus("starting"))) return undefined;
    // Another client is still writing to the native thread. A fresh session would split
    // the conversation.
    if (
      resumed._tag === "Failure" &&
      resumed.failure._tag === "ProviderAdapterThreadInUseError"
    ) {
      return loaded(yield* loadFromProvider(turnStart, Effect.fail(resumed.failure)));
    }

    yield* Effect.logWarning("Recovering provider context in a fresh native session", {
      driver: session.driver,
      providerThreadId: providerThread.id,
      runId,
      reason: uncertainDelivery
        ? "uncertain_history_delivery"
        : nativeSessionLacksKeptTurns
          ? "native_session_lacks_kept_turns"
          : rejectedHistory
            ? "rejected_native_history"
            : resumed._tag === "Success"
              ? "handoff_budget_exhausted"
              : "resume_failed",
      errorTag: resumed._tag === "Failure" ? resumed.failure._tag : "ContextHandoffBudgetError",
    });
    return yield* replaceNativeThread(turnStart, resumed._tag === "Failure", recoveryHandoff);
  });
};
