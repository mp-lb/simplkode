import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { LoadFromProvider } from "./loadFromProvider.ts";
import type { LoadedProviderThread } from "./loadedProviderThread.ts";
import type { CachedRecoveryHandoff } from "./prepareRecoveryHandoff.ts";
import type { makeRecoveryTurnItem } from "./recoveryTurnItem.ts";
import type { SettleStartFailure } from "./settleStartFailure.ts";
import type { TurnStart } from "./turnStartState.ts";
import { withRecoveryHandoff } from "./withRecoveryHandoff.ts";

/**
 * Loads the provider thread in a fresh native session and records the recovery summary it starts
 * from. Returns undefined when the start stops.
 */
export const makeReplaceNativeThread = (
  ctx: TurnStartContext,
  modules: {
    readonly settleStartFailure: SettleStartFailure;
    readonly loadFromProvider: LoadFromProvider;
    readonly recoveryTurnItem: ReturnType<typeof makeRecoveryTurnItem>;
  },
) => {
  const { eventSink, idAllocator, providerSessions } = ctx;
  const { settleStartFailure, loadFromProvider, recoveryTurnItem } = modules;
  return Effect.fnUntraced(function* (
    turnStart: TurnStart,
    resumeFailed: boolean,
    recoveryHandoff: CachedRecoveryHandoff,
  ) {
    const { projection, run, attempt, providerThread, providerSessionId, handoffs } = turnStart;
    const { session, opensFreshSession, resolvedRuntimePolicy } = turnStart;
    const replacement = yield* loadFromProvider(
      turnStart,
      session.ensureThread({
        threadId: projection.thread.id,
        title: projection.thread.title,
        modelSelection: run.modelSelection,
        runtimePolicy: resolvedRuntimePolicy,
        providerSessionId,
        // Clear the native ref to force a fresh session while preserving row identity.
        existingProviderThread: { ...providerThread, nativeThreadRef: null },
        // A fresh session that never loaded the broken history needs no replacement.
        ...(opensFreshSession && resumeFailed ? {} : { forceNewNativeThread: true }),
      }),
    );
    if (replacement === undefined) return undefined;
    if (
      replacement.nativeThreadRef?.nativeId != null &&
      replacement.nativeThreadRef.driver === providerThread.nativeThreadRef?.driver &&
      replacement.nativeThreadRef.nativeId === providerThread.nativeThreadRef.nativeId
    ) {
      // Never retried. Forget the load first, or the next turn would skip resume and start on
      // the reused session without this error or the recovery handoff.
      yield* providerSessions.forgetLoadedProviderThread({
        providerSessionId: session.providerSessionId,
        threadId: projection.thread.id,
        providerThread: replacement,
        modelSelection: run.modelSelection,
        runtimePolicy: resolvedRuntimePolicy,
      });
      yield* settleStartFailure(turnStart, {
        signal: "provider-thread-load-failure",
        title: "Provider turn failed to start",
        error: new ProviderAdapter.ProviderAdapterProtocolError({
          driver: session.driver,
          detail:
            "the provider returned its existing session when asked for a fresh one, so the conversation context could not be moved to a new session",
        }),
      });
      return undefined;
    }
    const { handoff, createdAt } = yield* recoveryHandoff;
    const handoffTurnItem = yield* recoveryTurnItem(turnStart, handoff, createdAt);
    const replacementWrite = yield* eventSink.writeIfRunCurrent({
      threadId: projection.thread.id,
      runId: run.id,
      activeAttemptId: attempt.id,
      expectedStatus: "starting",
      events: [
        {
          id: yield* idAllocator.allocate.event({ threadId: projection.thread.id }),
          type: "context-handoff.updated",
          threadId: projection.thread.id,
          runId: run.id,
          providerInstanceId: run.providerInstanceId,
          occurredAt: createdAt,
          payload: handoff,
        },
      ],
    });
    if (!replacementWrite.committed) return undefined;
    return {
      providerThread: replacement,
      effectiveHandoffs: withRecoveryHandoff(handoffs, run.id, handoff),
      resumeFellBack: true,
      recoveryTurnItem: handoffTurnItem,
      resumedHandoffContext: undefined,
      resumedRetryHandoff: undefined,
    } satisfies LoadedProviderThread;
  });
};
