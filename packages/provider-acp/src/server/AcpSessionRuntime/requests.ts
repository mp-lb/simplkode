import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import { sanitizeAcpStderrExcerpt } from "../stderr.ts";
import type { AcpSessionRequestLogEvent } from "./options.ts";
import { closeActiveAssistantSegment } from "./sessionUpdates.ts";
import { startupRequestTimeout } from "./constants.ts";
import type { AcpRuntimeState } from "./runtimeState.ts";

/** Logged ACP requests, startup timeouts and recording the agent's termination. */
export const makeAcpRuntimeRequests = (ctx: AcpRuntimeState) => {
  const {
    assistantSegmentRef,
    eventQueue,
    homeDirectory,
    options,
    sessionChangeCountRef,
    stderrDrained,
    stderrFailure,
    stderrTailRef,
    stoppingRef,
    terminationErrorRef,
    terminationRecorded,
  } = ctx;
  const ensureConnected = Effect.gen(function* () {
    const error = yield* Ref.get(terminationErrorRef);
    if (Option.isSome(error)) {
      return yield* error.value;
    }
    if (yield* Ref.get(stoppingRef)) {
      return yield* new EffectAcpErrors.AcpTransportError({
        detail: "The ACP session runtime is closed.",
        cause: undefined,
      });
    }
  });

  const enrichProcessExitWithStderr = (
    error: EffectAcpErrors.AcpError,
  ): Effect.Effect<EffectAcpErrors.AcpError> =>
    error._tag !== "AcpProcessExitedError" || (error.stderr?.trim().length ?? 0) > 0
      ? Effect.succeed(error)
      : Deferred.await(stderrDrained).pipe(
          Effect.timeout("250 millis"),
          Effect.ignore,
          Effect.andThen(Ref.get(stderrTailRef)),
          Effect.map((tail) => {
            const stderr = sanitizeAcpStderrExcerpt(tail, homeDirectory);
            return stderr.length === 0
              ? error
              : new EffectAcpErrors.AcpProcessExitedError({
                  ...(error.code !== undefined ? { code: error.code } : {}),
                  ...(error.signal !== undefined ? { signal: error.signal } : {}),
                  ...(error.pid !== undefined ? { pid: error.pid } : {}),
                  stderr,
                  ...(error.cause !== undefined ? { cause: error.cause } : {}),
                });
          }),
        );

  const recordTermination = Effect.fn("AcpSessionRuntime.recordTermination")(function* (
    error: EffectAcpErrors.AcpError,
  ) {
    if (yield* Ref.get(stoppingRef)) {
      return;
    }
    const enriched = yield* enrichProcessExitWithStderr(error);
    const firstTermination = yield* Ref.modify(terminationErrorRef, (current) =>
      Option.isSome(current)
        ? ([false, current] as const)
        : ([true, Option.some(enriched)] as const),
    );
    if (!firstTermination) {
      return yield* Deferred.await(terminationRecorded);
    }
    yield* Effect.gen(function* () {
      yield* closeActiveAssistantSegment({ queue: eventQueue, assistantSegmentRef });
      yield* Queue.offer(eventQueue, { _tag: "ConnectionTerminated", error: enriched });
      yield* options.onTermination?.(enriched) ?? Effect.void;
    }).pipe(Effect.ensuring(Deferred.succeed(terminationRecorded, undefined)));
  });

  const logRequest = (event: AcpSessionRequestLogEvent) =>
    options.requestLogger ? options.requestLogger(event) : Effect.void;

  const runLoggedSessionWrite = <A>(
    method: string,
    payload: unknown,
    effect: Effect.Effect<A, EffectAcpErrors.AcpError>,
  ): Effect.Effect<A, EffectAcpErrors.AcpError> =>
    Ref.update(sessionChangeCountRef, (count) => count + 1).pipe(
      Effect.andThen(runLoggedRequest(method, payload, effect)),
    );

  const withStartupTimeout = <A>(
    method: string,
    effect: Effect.Effect<A, EffectAcpErrors.AcpError>,
  ): Effect.Effect<A, EffectAcpErrors.AcpError> =>
    effect.pipe(
      Effect.timeoutOrElse({
        duration: startupRequestTimeout,
        orElse: () =>
          Effect.fail(
            new EffectAcpErrors.AcpTransportError({
              operation: "call-rpc",
              method,
              detail: `${method} timed out waiting for RPC response`,
              cause: undefined,
            }),
          ),
      }),
    );

  const runLoggedRequest = <A>(
    method: string,
    payload: unknown,
    effect: Effect.Effect<A, EffectAcpErrors.AcpError>,
  ): Effect.Effect<A, EffectAcpErrors.AcpError> =>
    logRequest({ method, payload, status: "started" }).pipe(
      Effect.flatMap(() =>
        (options.onStderr ? Effect.raceFirst(effect, Deferred.await(stderrFailure)) : effect).pipe(
          Effect.catch((error) =>
            enrichProcessExitWithStderr(error).pipe(Effect.flatMap(Effect.fail)),
          ),
          Effect.tap((result) =>
            logRequest({
              method,
              payload,
              status: "succeeded",
              result,
            }),
          ),
          Effect.onError((cause) =>
            logRequest({
              method,
              payload,
              status: "failed",
              cause,
            }),
          ),
        ),
      ),
    );
  return {
    ensureConnected,
    enrichProcessExitWithStderr,
    recordTermination,
    logRequest,
    runLoggedSessionWrite,
    withStartupTimeout,
    runLoggedRequest,
  };
};

export type AcpRuntimeRequests = ReturnType<typeof makeAcpRuntimeRequests>;
