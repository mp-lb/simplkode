import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import type * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { OpenCodeThreadState } from "../sessionState.ts";
import { isOpenCodeNotFound } from "../errors.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionSubagents } from "./subagents.ts";

/** Aborting native sessions and their descendants. */
export const makeOpenCodeSessionAbort = (
  ctx: OpenCodeSessionConnection & OpenCodeSessionEvents & OpenCodeSessionSubagents,
) => {
  const { client, interruptLaunchedSubagents, sdkCall } = ctx;
  const abortDescendants = Effect.fn("OpencodeAdapter.abortDescendants")(function* (
    rootId: string,
  ) {
    const visited = new Set([rootId]);
    const semaphore = Semaphore.makeUnsafe(8);
    const visit = Effect.fn("OpencodeAdapter.visit")(function* (
      sessionId: string,
      abort: boolean,
    ): Effect.fn.Return<OpenCodeRuntime.OpenCodeRuntimeError | undefined> {
      const abortResult = abort
        ? yield* sdkCall("session.abort", { sessionID: sessionId }, (signal) =>
            client.session.abort({ sessionID: sessionId }, { signal }),
          ).pipe(
            semaphore.withPermit,
            Effect.catchIf(isOpenCodeNotFound, () => Effect.void),
            Effect.result,
          )
        : undefined;
      const childrenResult = yield* sdkCall(
        "session.children",
        { sessionID: sessionId },
        (signal) => client.session.children({ sessionID: sessionId }, { signal }),
      ).pipe(
        semaphore.withPermit,
        Effect.catchIf(isOpenCodeNotFound, () => Effect.void),
        Effect.result,
      );
      const firstFailure = abortResult?._tag === "Failure" ? abortResult.failure : undefined;
      if (childrenResult._tag === "Failure") return firstFailure ?? childrenResult.failure;
      const fresh = (childrenResult.success?.data ?? []).filter((child) => {
        if (visited.has(child.id)) return false;
        visited.add(child.id);
        return true;
      });
      const failures = yield* Effect.forEach(fresh, (child) => visit(child.id, true), {
        concurrency: 8,
      });
      return firstFailure ?? failures.find((failure) => failure !== undefined);
    });
    const failure = yield* visit(rootId, false);
    if (failure) return yield* failure;
  }, Effect.timeout("15 seconds"));

  const abortRootSession = (state: OpenCodeThreadState) =>
    sdkCall("session.abort", { sessionID: state.nativeSessionId }, (signal) =>
      client.session.abort({ sessionID: state.nativeSessionId }, { signal }),
    ).pipe(Effect.timeout("10 seconds"));

  // Native aborts target the whole session, so replacement admission waits for all cleanup.
  const cleanupSessionWork = Effect.fn("OpencodeAdapter.cleanupSessionWork")(function* (
    state: OpenCodeThreadState,
    rootAbort: Effect.Effect<
      unknown,
      | Effect.Error<ReturnType<typeof abortRootSession>>
      | ProviderAdapter.ProviderAdapterInterruptTimeoutError
    >,
  ) {
    const root = yield* rootAbort.pipe(Effect.result);
    const descendants = yield* abortDescendants(state.nativeSessionId).pipe(Effect.result);
    yield* interruptLaunchedSubagents(state.nativeSessionId);
    if (root._tag === "Failure") return yield* root.failure;
    if (descendants._tag === "Failure") return yield* descendants.failure;
  });
  return { abortDescendants, abortRootSession, cleanupSessionWork };
};

export type OpenCodeSessionAbort = ReturnType<typeof makeOpenCodeSessionAbort>;
