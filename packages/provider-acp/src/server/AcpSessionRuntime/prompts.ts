import * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import { closeActiveAssistantSegment } from "./sessionUpdates.ts";
import { awaitPromptQueued } from "./state.ts";
import { defaultCancelTimeout } from "./constants.ts";
import type { AcpRuntimeState } from "./runtimeState.ts";
import type { AcpRuntimeRequests } from "./requests.ts";
import type { AcpRuntimeSpawn } from "./spawn.ts";
import type { AcpRuntimeClient } from "./client.ts";
import type { AcpRuntimeConfiguration } from "./configuration.ts";

/** Draining events, joining and cancelling prompts, and retiring the runtime. */
export const makeAcpRuntimePrompts = (
  ctx: AcpRuntimeState &
    AcpRuntimeRequests &
    AcpRuntimeSpawn &
    AcpRuntimeClient &
    AcpRuntimeConfiguration,
) => {
  const {
    acp,
    activePromptRef,
    assistantSegmentRef,
    assistantUpdatesOpenRef,
    child,
    eventQueue,
    getStartedState,
    notificationSemaphore,
    options,
    recordTermination,
    runtimeClosed,
    stoppingRef,
    terminationErrorRef,
  } = ctx;
  const drainEvents = Effect.gen(function* () {
    if (yield* Ref.get(stoppingRef)) {
      return;
    }
    const acknowledge = yield* Deferred.make<void>();
    yield* notificationSemaphore.withPermit(
      Effect.gen(function* () {
        if (Option.isNone(yield* Ref.get(activePromptRef))) {
          yield* Ref.set(assistantUpdatesOpenRef, false);
          yield* closeActiveAssistantSegment({ queue: eventQueue, assistantSegmentRef });
        }
        yield* Queue.offer(eventQueue, { _tag: "EventStreamBarrier", acknowledge });
      }),
    );
    yield* Effect.raceFirst(Deferred.await(acknowledge), Deferred.await(runtimeClosed));
  });

  const retireRuntime = Effect.fn("AcpSessionRuntime.retireRuntime")(function* (
    error: EffectAcpErrors.AcpError,
  ) {
    yield* recordTermination(error);
    yield* child.kill({ forceKillAfter: "1 second" }).pipe(Effect.ignore);
  });

  const joinPrompt = (
    fiber: Fiber.Fiber<EffectAcpSchema.PromptResponse, EffectAcpErrors.AcpError>,
  ) =>
    Fiber.join(fiber).pipe(
      Effect.catchCauseIf(
        (cause) => options.cancelBehavior !== "wait-for-prompt" && Cause.hasInterruptsOnly(cause),
        (_cause) =>
          Effect.succeed({ stopReason: "cancelled" } satisfies EffectAcpSchema.PromptResponse),
      ),
    );

  const cancel = Effect.gen(function* () {
    const started = yield* getStartedState;
    const activePrompt = yield* Ref.get(activePromptRef);
    const cancelPayload = {
      sessionId: started.sessionId,
      ...(options.cancelMeta === undefined ? {} : { _meta: options.cancelMeta }),
    } satisfies EffectAcpSchema.CancelNotification;
    // An agent drops a cancel that reaches it before the prompt it targets, so the cancel waits
    // until the prompt is queued, for at most the cancel timeout.
    const promptQueued = Option.isSome(activePrompt)
      ? awaitPromptQueued(activePrompt.value).pipe(
          Effect.timeoutOption(options.cancelTimeout ?? defaultCancelTimeout),
        )
      : Effect.void;
    if (options.cancelBehavior !== "wait-for-prompt") {
      if (options.interruptPromptOnCancel === false) {
        yield* promptQueued;
        return yield* acp.agent.cancel(cancelPayload);
      }
      if (Option.isSome(activePrompt)) {
        yield* Fiber.interrupt(activePrompt.value.fiber).pipe(Effect.ignore);
      }
      // Write cancel before a replacement prompt can reach the agent.
      yield* acp.agent.cancel(cancelPayload).pipe(Effect.ignore);
      return;
    }

    yield* promptQueued;
    yield* acp.agent.cancel(cancelPayload);
    if (Option.isNone(activePrompt)) {
      return;
    }
    const completed = yield* Effect.gen(function* () {
      const result = yield* Fiber.await(activePrompt.value.fiber);
      yield* Deferred.await(activePrompt.value.completed);
      if (Option.isNone(yield* Ref.get(terminationErrorRef))) {
        yield* drainEvents;
      }
      return result;
    }).pipe(Effect.timeoutOption(options.cancelTimeout ?? defaultCancelTimeout));
    if (Option.isNone(completed)) {
      const error = new EffectAcpErrors.AcpTransportError({
        operation: "call-rpc",
        method: "session/cancel",
        detail: "The ACP agent did not finish cancellation. Its process was stopped.",
        cause: undefined,
      });
      yield* retireRuntime(error);
      return yield* error;
    }
    if (Exit.isFailure(completed.value)) {
      return yield* Effect.failCause(completed.value.cause);
    }
  });
  return { drainEvents, retireRuntime, joinPrompt, cancel };
};
