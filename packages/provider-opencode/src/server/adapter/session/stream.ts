import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Queue from "effect/Queue";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import { makeProviderFailure } from "@mp-lb/simplkode-provider-core/server/failure";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionSubagents } from "./subagents.ts";
import type { OpenCodeSessionAbort } from "./abort.ts";
import type { OpenCodeSessionTurns } from "./turns.ts";
import type { OpenCodeSessionEventRouting } from "./eventRouting.ts";

/** Following OpenCode's event stream, and closing the session. */
export const makeOpenCodeSessionStream = Effect.fnUntraced(function* (
  ctx: OpenCodeSessionConnection
    & OpenCodeSessionState
    & OpenCodeSessionEvents
    & OpenCodeSessionSubagents
    & OpenCodeSessionAbort
    & OpenCodeSessionTurns
    & OpenCodeSessionEventRouting,
) {
  const {
    abortController,
    abortDescendants,
    busySessionIds,
    client,
    closingCell,
    connection,
    events,
    finalizeTurn,
    handleEvent,
    nativeStreamFailureCell,
    scope,
    sdkCall,
    sessionErrorOutcomes,
    settleLaunchedSubagents,
    threads,
    unstartedSessionIds,
    updateProviderSession,
  } = ctx;
  const subscription = yield* sdkCall("event.subscribe", {}, () =>
    client.event.subscribe(undefined, { signal: abortController.signal }),
  );
  yield* Scope.addFinalizer(
    scope,
    Effect.sync(() => abortController.abort()),
  );
  yield* Stream.fromAsyncIterable(
    subscription.stream,
    (cause) =>
      new OpenCodeRuntime.OpenCodeRuntimeError({
        operation: "event.subscribe",
        detail: OpenCodeRuntime.openCodeRuntimeErrorDetail(cause),
        cause,
      }),
  ).pipe(
    Stream.runForEach(handleEvent),
    Effect.exit,
    Effect.flatMap((exit) =>
      Effect.gen(function* () {
        busySessionIds.clear();
        unstartedSessionIds.clear();
        sessionErrorOutcomes.clear();
        if (closingCell.value || abortController.signal.aborted) return;
        const detail = Exit.isSuccess(exit)
          ? "OpenCode event stream ended unexpectedly."
          : OpenCodeRuntime.openCodeRuntimeErrorDetail(Cause.squash(exit.cause));
        nativeStreamFailureCell.value = makeProviderFailure({
          message: detail,
          class: "transport_error",
        });
        yield* updateProviderSession("error", detail);
        for (const state of threads.values()) {
          // No continuation can admit a wake this stream will never finish.
          state.wake = null;
          if (state.activeTurn !== null)
            yield* finalizeTurn(state, state.activeTurn, "failed", {
              failure: makeProviderFailure({ message: detail, class: "transport_error" }),
              threadDisposition: "broken",
            });
          yield* settleLaunchedSubagents(state.nativeSessionId, "failed");
        }
        yield* Queue.end(events);
      }),
    ),
    Effect.forkIn(scope),
  );

  if (!connection.external && connection.exitCode !== null) {
    yield* connection.exitCode.pipe(
      Effect.flatMap((code) =>
        abortController.signal.aborted
          ? Effect.void
          : Effect.gen(function* () {
              const detail = `OpenCode server exited unexpectedly (${code}).`;
              nativeStreamFailureCell.value = makeProviderFailure({
                message: detail,
                class: "transport_error",
              });
              yield* updateProviderSession("error", detail);
              for (const state of threads.values()) {
                state.wake = null;
                if (state.activeTurn !== null) {
                  yield* finalizeTurn(state, state.activeTurn, "failed", {
                    failure: makeProviderFailure({
                      message: detail,
                      class: "transport_error",
                    }),
                    threadDisposition: "broken",
                  });
                }
              }
            }),
      ),
      Effect.forkIn(scope),
    );
  }

  if (connection.external) {
    yield* Scope.addFinalizer(
      scope,
      Effect.suspend(() =>
        Effect.forEach(
          Array.from(threads.values()).filter((state) => state.parentSubagent === null),
          (state) =>
            sdkCall("session.abort", { sessionID: state.nativeSessionId }, (signal) =>
              client.session.abort({ sessionID: state.nativeSessionId }, { signal }),
            ).pipe(
              Effect.timeout("1 second"),
              Effect.ignore({ log: true }),
              Effect.andThen(
                abortDescendants(state.nativeSessionId).pipe(
                  Effect.timeout("1 second"),
                  Effect.ignore({ log: true }),
                ),
              ),
            ),
          { concurrency: 8, discard: true },
        ),
      ),
    );
  }

  yield* Scope.addFinalizer(
    scope,
    Effect.sync(() => {
      closingCell.value = true;
      for (const state of threads.values()) state.wake = null;
    }),
  );
  return { subscription };
});
