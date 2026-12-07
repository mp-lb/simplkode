import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { makeHandoffContextForThread } from "./handoffContextForThread.ts";
import type { LoadedProviderThread } from "./loadedProviderThread.ts";
import type { makePrepareRetryHandoff } from "./prepareRetryHandoff.ts";
import type { SettleStartFailure } from "./settleStartFailure.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * Settles the context the loaded thread needs delivered with the turn, and fails a native resume
 * the session can't do. Returns undefined when the start stops.
 */
export const makeResolveTurnContext = (modules: {
  readonly settleStartFailure: SettleStartFailure;
  readonly handoffContextForThread: ReturnType<typeof makeHandoffContextForThread>;
  readonly prepareRetryHandoff: ReturnType<typeof makePrepareRetryHandoff>;
}) => {
  const { settleStartFailure, handoffContextForThread, prepareRetryHandoff } = modules;
  return Effect.fnUntraced(function* (turnStart: TurnStart, loaded: LoadedProviderThread) {
    const { providerThread, manualResume, unsentResumeMessage } = turnStart;
    const { session, runControls, restartNote, noteContinuation } = turnStart;
    const { isCurrentAttemptInStatus } = runControls;
    const { effectiveHandoffs, resumeFellBack, resumedHandoffContext, resumedRetryHandoff } =
      loaded;
    if (!(yield* isCurrentAttemptInStatus("starting"))) {
      return undefined;
    }
    const now = yield* DateTime.now;
    const handoffContext =
      resumedHandoffContext ?? handoffContextForThread(turnStart, loaded.providerThread);
    const retryHandoff =
      resumedRetryHandoff ??
      (yield* prepareRetryHandoff(turnStart, handoffContext, resumeFellBack));
    const carriesPendingContext =
      effectiveHandoffs.length > 0 ||
      retryHandoff.handoffs.length > 0 ||
      retryHandoff.attachments.length > 0 ||
      restartNote !== "" ||
      noteContinuation;
    // Pending context turns the resume into a prompted turn, which needs no native resume.
    if (
      manualResume &&
      unsentResumeMessage === undefined &&
      session.resumeTurn === undefined &&
      !carriesPendingContext
    ) {
      yield* settleStartFailure(turnStart, {
        signal: "resume-unsupported",
        title: "Native resume is unavailable",
        error: new ProviderAdapter.ProviderResumeUnsupportedError({
          driver: session.driver,
          providerThreadId: providerThread.id,
        }),
      });
      return undefined;
    }
    return { now, handoffContext, retryHandoff, carriesPendingContext };
  });
};

export type TurnContext = NonNullable<
  Effect.Success<ReturnType<ReturnType<typeof makeResolveTurnContext>>>
>;
