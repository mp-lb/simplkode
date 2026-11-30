import * as Effect from "effect/Effect";
import { isProviderAdapterOpenSessionError } from "../turnStartFailures.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { SettleStartFailure } from "./settleStartFailure.ts";
import type { OpenedSession, RunSetup, StartingRun } from "./turnStartState.ts";

/**
 * Opens (or reuses) the run's provider session. Returns undefined when the start stops (settled,
 * or no longer the current attempt).
 */
export const makeOpenProviderSession = (
  ctx: TurnStartContext,
  settleStartFailure: SettleStartFailure,
) => {
  const { providerSessions } = ctx;
  return Effect.fnUntraced(function* (starting: StartingRun & RunSetup) {
    const { input, projection, run, providerThread, providerSessionId } = starting;
    const { runControls, resolvedRuntimePolicy } = starting;
    const { isCurrentAttemptInStatus } = runControls;
    const existingSessionProjection = projection.providerSessions.find(
      (candidate) => candidate.id === providerSessionId,
    );
    const brokenNativeThread = providerThread.status === "error";
    // Opened without the broken native id, a session that was not live starts fresh.
    const opensFreshSession =
      brokenNativeThread &&
      providerThread.nativeThreadRef !== null &&
      !(yield* providerSessions.isLive(providerSessionId));
    const sessionResult = yield* Effect.result(
      providerSessions.open({
        threadId: projection.thread.id,
        providerSessionId,
        modelSelection: run.modelSelection,
        runtimePolicy: resolvedRuntimePolicy,
        ...(existingSessionProjection === undefined
          ? {}
          : { resumeFromSession: existingSessionProjection }),
        ...(providerThread.nativeThreadRef?.nativeId == null || brokenNativeThread
          ? {}
          : { initialNativeThreadId: providerThread.nativeThreadRef.nativeId }),
        ...(providerThread.nativeMetadata?.itemIdentityVersion === undefined
          ? {}
          : {
              initialProviderItemIdentityVersion:
                providerThread.nativeMetadata.itemIdentityVersion,
            }),
      }),
    );
    if (sessionResult._tag === "Failure") {
      const failure = sessionResult.failure;
      const requiresSignIn =
        "cause" in failure &&
        isProviderAdapterOpenSessionError(failure.cause) &&
        failure.cause.requiresSignIn === true;
      if (input.willRetry === true && !requiresSignIn) return yield* failure;
      yield* settleStartFailure(starting, {
        signal: "provider-session-open-failure",
        title: "Provider session failed to open",
        error: sessionResult.failure,
      });
      return undefined;
    }
    const session = sessionResult.success;
    if (!(yield* isCurrentAttemptInStatus("starting"))) return undefined;
    return { session, opensFreshSession } satisfies OpenedSession;
  });
};
