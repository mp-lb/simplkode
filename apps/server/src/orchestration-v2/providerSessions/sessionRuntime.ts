import type * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import type * as Queue from "effect/Queue";
import type * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { normalizeModelMetricLabel } from "../../observability/Attributes.ts";
import {
  providerTurnDuration,
  providerTurnsTotal,
  withMetrics,
} from "../../observability/Metrics.ts";
import {
  busyTurnKey,
  type ProviderSessionEventSignal,
  providerThreadLoadKey,
} from "./liveSessions.ts";
import type { SessionSubscribers } from "./sessionSubscribers.ts";
import type { SessionThreadAttachments } from "./sessionThreadAttachments.ts";
import type { SessionRelease } from "./sessionRelease.ts";

/** Past adapters' own 10 s stop fallbacks, so they settle first when the provider answers at all. */
export const PROVIDER_INTERRUPT_TIMEOUT_MS = 15 * 1000;

/**
 * Wraps an adapter's session runtime so the manager sees its activity, attachments and
 * subscriptions.
 */
export const makeSessionRuntime = (
  ctx: SessionSubscribers &
    SessionThreadAttachments &
    SessionRelease,
) => {
  const {
    ensureThreadAttached,
    forgetProviderThreadLoaded,
    holdThreadLoaded,
    isProviderThreadLoaded,
    makeEventSubscription,
    markBusy,
    markIdle,
    markProviderThreadLoaded,
    observeActivity,
    touchActivity,
  } = ctx;
  const decorateRuntime = (
    runtime: ProviderAdapter.ProviderAdapterV2SessionRuntime,
    eventSubscribers: Ref.Ref<
      ReadonlyMap<number, Queue.Queue<ProviderSessionEventSignal, Cause.Done>>
    >,
  ): ProviderAdapter.ProviderAdapterV2SessionRuntime => {
    const providerSessionId = runtime.providerSessionId;
    const subscribeEvents = makeEventSubscription(eventSubscribers);
    const turnMetrics = (operation: string, model?: string) =>
      withMetrics({
        counter: providerTurnsTotal,
        ...(operation === "send" ? { timer: providerTurnDuration } : {}),
        attributes: {
          provider: runtime.driver,
          operation,
          modelFamily: normalizeModelMetricLabel(model),
        },
      });
    // A start, continuation or compaction keeps the session busy until its turn.terminal.
    const busyTurn = <E>(
      input: Pick<
        ProviderAdapter.ProviderAdapterV2TurnInput,
        "threadId" | "providerThread" | "runOrdinal" | "runId"
      >,
      run: () => Effect.Effect<void, E>,
    ) =>
      observeActivity(
        providerSessionId,
        ensureThreadAttached({
          providerSessionId,
          threadId: input.threadId,
          providerInstanceId: runtime.instanceId,
        }),
      ).pipe(
        // Failed or stopped starts may omit turn.terminal; clear their turns so sessions can idle.
        Effect.andThen(
          holdThreadLoaded({
            providerSessionId,
            threadId: input.threadId,
            providerThread: input.providerThread,
          }),
        ),
        Effect.andThen(
          Effect.acquireUseRelease(
            markBusy(
              providerSessionId,
              busyTurnKey(input.providerThread.id, input.runOrdinal),
              runtime,
            ).pipe(
              Effect.catchCause((cause) =>
                Effect.logWarning("orchestration-v2.driver-session.activity-failed", {
                  providerSessionId,
                  cause,
                }).pipe(Effect.as(true)),
              ),
              // A release between attach and markBusy leaves nothing to mark: fail the
              // start instead of running it on a runtime being torn down.
              Effect.flatMap((marked) =>
                marked
                  ? Effect.void
                  : Effect.fail(
                      new ProviderAdapter.ProviderAdapterTurnStartError({
                        driver: runtime.driver,
                        threadId: input.threadId,
                        providerThreadId: input.providerThread.id,
                        runId: input.runId,
                        cause: "The provider session was released while the turn started.",
                      }),
                    ),
              ),
            ),
            run,
            (_, exit) =>
              Exit.isFailure(exit)
                ? observeActivity(
                    providerSessionId,
                    markIdle(providerSessionId, input.providerThread.id, input.runOrdinal),
                  ).pipe(
                    // A failed start can leave its native thread gone (Claude rejecting a
                    // resume), so the next start must ask the adapter to resume it again.
                    Effect.andThen(
                      forgetProviderThreadLoaded({
                        providerSessionId,
                        threadId: input.threadId,
                        runtime,
                      }),
                    ),
                  )
                : Effect.void,
          ),
        ),
      );
    return {
      ...runtime,
      // Pi replaces its session snapshot as metadata changes.
      get providerSession() {
        return runtime.providerSession;
      },
      subscribeEvents,
      events: Stream.unwrap(
        subscribeEvents.pipe(Effect.map((subscription) => subscription.events)),
      ),
      ensureThread: (input) =>
        observeActivity(
          providerSessionId,
          ensureThreadAttached({
            providerSessionId,
            threadId: input.threadId,
            providerInstanceId: runtime.instanceId,
          }),
        ).pipe(
          Effect.andThen(runtime.ensureThread(input)),
          Effect.tap((providerThread) =>
            markProviderThreadLoaded({
              providerSessionId,
              threadId: input.threadId,
              providerThreadKey: providerThreadLoadKey({
                runtime,
                providerThread,
                modelSelection: input.modelSelection,
                runtimePolicy: input.runtimePolicy,
              }),
            }),
          ),
        ),
      resumeThread: (input) => {
        const threadId = input.threadId ?? input.providerThread.appThreadId;
        if (threadId === null || threadId === undefined) {
          return runtime.resumeThread(input);
        }
        const providerThreadKey = providerThreadLoadKey({
          runtime,
          providerThread: input.providerThread,
          ...(input.modelSelection === undefined
            ? {}
            : { modelSelection: input.modelSelection }),
          ...(input.runtimePolicy === undefined ? {} : { runtimePolicy: input.runtimePolicy }),
        });
        return observeActivity(
          providerSessionId,
          ensureThreadAttached({
            providerSessionId,
            threadId,
            providerInstanceId: runtime.instanceId,
          }),
        ).pipe(
          Effect.andThen(
            holdThreadLoaded({
              providerSessionId,
              threadId,
              providerThread: input.providerThread,
            }),
          ),
          Effect.andThen(
            isProviderThreadLoaded({ providerSessionId, threadId, providerThreadKey }),
          ),
          Effect.flatMap((loaded) =>
            loaded ? Effect.succeed(input.providerThread) : runtime.resumeThread(input),
          ),
          Effect.tap((providerThread) =>
            markProviderThreadLoaded({
              providerSessionId,
              threadId,
              providerThreadKey: providerThreadLoadKey({
                runtime,
                providerThread,
                ...(input.modelSelection === undefined
                  ? {}
                  : { modelSelection: input.modelSelection }),
                ...(input.runtimePolicy === undefined
                  ? {}
                  : { runtimePolicy: input.runtimePolicy }),
              }),
            }),
          ),
        );
      },
      startTurn: (input) =>
        busyTurn(input, () =>
          runtime.startTurn(input).pipe(turnMetrics("send", input.modelSelection.model)),
        ),
      ...(runtime.resumeTurn === undefined
        ? {}
        : {
            resumeTurn: (input: ProviderAdapter.ProviderAdapterV2ResumeTurnInput) =>
              busyTurn(input, () =>
                runtime.resumeTurn!(input).pipe(
                  turnMetrics("resume", input.modelSelection.model),
                ),
              ),
          }),
      ...(runtime.compactThread === undefined
        ? {}
        : {
            compactThread: (input: ProviderAdapter.ProviderAdapterV2TurnInput) =>
              busyTurn(input, () =>
                runtime.compactThread!(input).pipe(
                  turnMetrics("compact", input.modelSelection.model),
                ),
              ),
          }),
      steerTurn: (input) =>
        observeActivity(providerSessionId, touchActivity(providerSessionId)).pipe(
          Effect.andThen(runtime.steerTurn(input).pipe(turnMetrics("steer"))),
        ),
      // A provider starved of memory can stop answering, so no caller may wait on it unbounded.
      interruptTurn: (input) =>
        observeActivity(providerSessionId, touchActivity(providerSessionId)).pipe(
          Effect.andThen(
            runtime.interruptTurn(input).pipe(
              Effect.timeoutOrElse({
                duration: PROVIDER_INTERRUPT_TIMEOUT_MS,
                orElse: () =>
                  Effect.fail(
                    new ProviderAdapter.ProviderAdapterInterruptTimeoutError({
                      driver: runtime.driver,
                      providerThreadId: input.providerThread.id,
                      providerTurnId: input.providerTurnId,
                      timeoutMs: PROVIDER_INTERRUPT_TIMEOUT_MS,
                    }),
                  ),
              }),
              turnMetrics("interrupt"),
            ),
          ),
        ),
      respondToRuntimeRequest: (input) =>
        observeActivity(providerSessionId, touchActivity(providerSessionId)).pipe(
          Effect.andThen(
            runtime
              .respondToRuntimeRequest(input)
              .pipe(turnMetrics("runtime-request-response")),
          ),
        ),
    };
  };
  return { decorateRuntime };
};

export type SessionRuntime = ReturnType<typeof makeSessionRuntime>;
