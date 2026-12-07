import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type { ThreadId } from "@mp-lb/simplkode-contracts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import { OPENCODE_PROVIDER } from "../constants.ts";
import type { OpenCodeThreadState, OpenCodeWake } from "../sessionState.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionAbort } from "./abort.ts";

/** Wakes: offering, stopping and cancelling the turn that reads background results. */
export const makeOpenCodeSessionWakes = (
  ctx: OpenCodeSessionInput & OpenCodeSessionState & OpenCodeSessionEvents & OpenCodeSessionAbort,
) => {
  const {
    abortRootSession,
    cleanupSessionWork,
    closingCell,
    continuationRequests,
    eventPermit,
    nativeStreamFailureCell,
    updateProviderSession,
  } = ctx;
  const cancelWake = Effect.fn("OpencodeAdapter.cancelWake")(
    function* (state: OpenCodeThreadState, wake: OpenCodeWake) {
      if (closingCell.value || nativeStreamFailureCell.value !== null || state.wake !== wake) return;
      wake.cancelling = true;
      // prompt.ts publishes its user message before run-state.ts registers a cancellable runner.
      // A noReply prompt saves one and never runs, so an undecided wake is aborted anyway.
      const running =
        wake.offered ||
        (yield* Deferred.await(wake.admission).pipe(
          Effect.timeoutOption("10 seconds"),
          Effect.map(Option.getOrElse(() => true)),
        ));
      yield* cleanupSessionWork(state, running ? abortRootSession(state) : Effect.void).pipe(
        Effect.tapError(() =>
          Effect.gen(function* () {
            if (yield* Deferred.isDone(wake.settled)) return;
            nativeStreamFailureCell.value = makeProviderFailure({
              message:
                "OpenCode cancellation failed before native idle; reconnect the provider session.",
              class: "transport_error",
            });
            yield* updateProviderSession("error", nativeStreamFailureCell.value.message);
          }),
        ),
      );
    },
    (effect, state, wake) =>
      effect.pipe(
        Effect.ensuring(
          Effect.sync(() => {
            if (state.wake === wake) state.wake = null;
          }),
        ),
      ),
  );

  const stopWake = (state: OpenCodeThreadState, wake: OpenCodeWake) =>
    state.lifecyclePermit.withPermit(
      cancelWake(state, wake).pipe(Effect.ignore({ log: true })),
    );

  const offerWake = (state: OpenCodeThreadState, wake: OpenCodeWake, threadId: ThreadId) =>
    continuationRequests.offer({
      threadId,
      providerThreadId: state.providerThread.id,
      driver: OPENCODE_PROVIDER,
      detail: null,
      delivery: "adapter_buffered",
      dispatchIfCurrent: (dispatch) =>
        eventPermit.withPermit(
          Effect.suspend(() =>
            state.wake === wake &&
            !wake.cancelling &&
            !closingCell.value &&
            nativeStreamFailureCell.value === null
              ? Effect.asSome(dispatch)
              : Effect.succeedNone,
          ),
        ),
      clearIfCurrent: () => stopWake(state, wake),
      onRunEndedWithoutStarting: () => stopWake(state, wake),
    });
  return { cancelWake, stopWake, offerWake };
};

export type OpenCodeSessionWakes = ReturnType<typeof makeOpenCodeSessionWakes>;
