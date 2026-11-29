import * as Cause from "effect/Cause";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as SubscriptionRef from "effect/SubscriptionRef";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import {
  extractModelConfigId,
  parseSessionModeState,
  waitForSessionLoadReplayIdle,
} from "../runtimeModel.ts";
import type { AcpSessionRuntimeStartResult } from "./options.ts";
import { sessionConfigOptionsFromSetup } from "./configOptions.ts";
import type { AcpStartedState } from "./state.ts";
import { defaultSessionLoadReplayIdleGap, defaultSessionLoadTimeout } from "./constants.ts";
import type { AcpRuntimeState } from "./runtimeState.ts";
import type { AcpRuntimeRequests } from "./requests.ts";
import type { AcpRuntimeClient } from "./client.ts";
import type { AcpRuntimeConfiguration } from "./configuration.ts";

/** Loading a session: adopting it, waiting for its replay to go idle, and following a late load. */
export const makeAcpRuntimeSessionLoad = (
  ctx: AcpRuntimeState &
    AcpRuntimeRequests &
    AcpRuntimeClient &
    AcpRuntimeConfiguration,
) => {
  const {
    acp,
    assistantSegmentRef,
    configOptionsRef,
    eventQueue,
    getStartedState,
    lateSessionLoadRef,
    logRequest,
    modeStateRef,
    notificationSemaphore,
    options,
    processSessionUpdate,
    runtimeScope,
    sessionChangeCountRef,
    sessionLoadGateRef,
    sessionLoadSemaphore,
    startStateRef,
    stoppingRef,
    toolCallsRef,
  } = ctx;
  const adoptSession = Effect.fn("AcpSessionRuntime.adoptSession")(function* (
    sessionId: string,
    sessionSetupResult:
      | EffectAcpSchema.ForkSessionResponse
      | EffectAcpSchema.LoadSessionResponse
      | EffectAcpSchema.NewSessionResponse
      | EffectAcpSchema.ResumeSessionResponse,
  ): Effect.fn.Return<AcpSessionRuntimeStartResult, EffectAcpErrors.AcpError> {
    const current = yield* getStartedState;
    const meta = sessionSetupResult._meta;
    const syntheticReplayIdle =
      meta !== null &&
      typeof meta === "object" &&
      !Array.isArray(meta) &&
      (meta as { readonly simplcodeSessionLoadReady?: unknown }).simplcodeSessionLoadReady === "replay_idle";
    const extractedModelConfigId = extractModelConfigId(sessionSetupResult);
    const nextModelConfigId =
      extractedModelConfigId ?? (syntheticReplayIdle ? current.modelConfigId : undefined);
    const nextModeState = parseSessionModeState(sessionSetupResult);
    if (nextModeState !== undefined) {
      yield* Ref.set(modeStateRef, nextModeState);
    } else if (!syntheticReplayIdle) {
      yield* Ref.set(modeStateRef, undefined);
    }
    // Synthetic replay-idle load responses only carry initialize model/mode
    // meta; preserve live configOptions so setConfigOption still validates.
    if (
      sessionSetupResult.configOptions !== undefined &&
      sessionSetupResult.configOptions !== null
    ) {
      yield* SubscriptionRef.set(
        configOptionsRef,
        sessionConfigOptionsFromSetup(sessionSetupResult),
      );
    } else if (!syntheticReplayIdle) {
      yield* SubscriptionRef.set(
        configOptionsRef,
        sessionConfigOptionsFromSetup(sessionSetupResult),
      );
    }
    const nextState = {
      sessionId,
      initializeResult: current.initializeResult,
      sessionSetupResult,
      modelConfigId: nextModelConfigId,
    } satisfies AcpStartedState;
    yield* Ref.set(toolCallsRef, new Map());
    yield* Ref.set(assistantSegmentRef, { nextSegmentIndex: 0 });
    yield* Ref.set(startStateRef, { _tag: "Started", result: nextState });
    return nextState;
  });

  const cancelLateSessionLoad = Ref.getAndSet(lateSessionLoadRef, Option.none()).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.void,
        onSome: (late) => Fiber.interrupt(late.response),
      }),
    ),
    Effect.asVoid,
  );

  // Adopts the agent's real session/load response after a replay-idle start.
  // Anything that changed the session or its configuration in between is newer
  // than this response, so the response is dropped instead of applied.
  const followLateSessionLoad = Effect.fn("AcpSessionRuntime.followLateSessionLoad")(function* (
    started: AcpStartedState,
    // Notifications counted after this baseline are newer than the response.
    provisionalChangeCount?: number,
  ) {
    const late = yield* Ref.get(lateSessionLoadRef);
    if (Option.isNone(late) || late.value.provisional !== started.sessionSetupResult) {
      return;
    }
    const { payload, response: lateFiber } = late.value;
    const provisionalConfigOptions = yield* SubscriptionRef.get(configOptionsRef);
    const provisionalModeState = yield* Ref.get(modeStateRef);
    const baselineChangeCount = provisionalChangeCount ?? (yield* Ref.get(sessionChangeCountRef));
    const adoptLateResponse = Effect.fn("AcpSessionRuntime.adoptLateSessionLoad")(function* (
      response: EffectAcpSchema.LoadSessionResponse,
    ) {
      const current = yield* Ref.get(lateSessionLoadRef);
      const startState = yield* Ref.get(startStateRef);
      if (
        Option.isNone(current) ||
        current.value.response !== lateFiber ||
        startState._tag !== "Started" ||
        startState.result !== started ||
        (yield* Ref.get(stoppingRef)) ||
        (yield* SubscriptionRef.get(configOptionsRef)) !== provisionalConfigOptions ||
        (yield* Ref.get(modeStateRef)) !== provisionalModeState ||
        (yield* Ref.get(sessionChangeCountRef)) !== baselineChangeCount
      ) {
        return;
      }
      yield* Ref.set(lateSessionLoadRef, Option.none());
      const result = {
        ...started,
        sessionSetupResult: response,
        modelConfigId: extractModelConfigId(response) ?? started.modelConfigId,
      };
      yield* Ref.set(startStateRef, { _tag: "Started", result });
      const modeState = parseSessionModeState(response);
      if (modeState !== undefined) {
        yield* Ref.set(modeStateRef, modeState);
      }
      if (response.configOptions != null) {
        yield* processSessionUpdate({
          sessionId: started.sessionId,
          update: { sessionUpdate: "config_option_update", configOptions: response.configOptions },
        });
      } else if (modeState !== undefined) {
        yield* processSessionUpdate({
          sessionId: started.sessionId,
          update: { sessionUpdate: "current_mode_update", currentModeId: modeState.currentModeId },
        });
      }
      yield* Queue.offer(eventQueue, { _tag: "SessionSetupAdopted", result });
    });
    yield* Fiber.join(lateFiber).pipe(
      Effect.flatMap(
        Option.match({
          onNone: () =>
            Effect.fail(
              new EffectAcpErrors.AcpTransportError({
                operation: "call-rpc",
                method: "session/load",
                detail: "session/load timed out after replay idle",
                cause: undefined,
              }),
            ),
          onSome: (response) =>
            notificationSemaphore.withPermit(adoptLateResponse(response)).pipe(
              Effect.andThen(
                logRequest({
                  method: "session/load",
                  payload,
                  status: "succeeded",
                  result: response,
                }),
              ),
            ),
        }),
      ),
      // Supersession and shutdown interrupt the request; only a real failure
      // or timeout is worth a failed log.
      Effect.onError((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.void
          : logRequest({ method: "session/load", payload, status: "failed", cause }),
      ),
      Effect.ignore,
      Effect.forkIn(runtimeScope),
    );
  });

  const runLoadSessionWithReplayIdle = (
    loadPayload: EffectAcpSchema.LoadSessionRequest,
    initializeResult: EffectAcpSchema.InitializeResponse,
  ): Effect.Effect<EffectAcpSchema.LoadSessionResponse, EffectAcpErrors.AcpError> =>
    sessionLoadSemaphore.withPermits(1)(
      Effect.gen(function* () {
        const sessionLoadTimeout = Duration.fromInputUnsafe(
          options.sessionLoadTimeout ?? defaultSessionLoadTimeout,
        );
        const sessionLoadReplayIdleGap = Duration.fromInputUnsafe(
          options.sessionLoadReplayIdleGap ?? defaultSessionLoadReplayIdleGap,
        );

        yield* Ref.set(
          sessionLoadGateRef,
          Option.some({
            active: true,
            sessionId: loadPayload.sessionId,
            lastActivityAtMillis: undefined,
            idleGap: sessionLoadReplayIdleGap,
            initializeResult,
          }),
        );

        yield* cancelLateSessionLoad;
        return yield* Effect.gen(function* () {
          yield* logRequest({
            method: "session/load",
            payload: loadPayload,
            status: "started",
          });

          // Forked so a replay-idle win leaves the request running; the timeout
          // still bounds it and the runtime scope cancels it on shutdown.
          const responseFiber = yield* acp.agent
            .loadSession(loadPayload)
            .pipe(Effect.timeoutOption(sessionLoadTimeout), Effect.forkIn(runtimeScope));
          const awaitResponse = Fiber.join(responseFiber).pipe(
            Effect.map(Option.map((response) => ({ response, provisional: false }))),
          );
          const loadOrReplayIdle =
            options.sessionLoadReplayIdleReadiness === true
              ? Effect.gen(function* () {
                  const idleFiber = yield* waitForSessionLoadReplayIdle({
                    gateRef: sessionLoadGateRef,
                  }).pipe(Effect.forkIn(runtimeScope));
                  return yield* Effect.raceFirst(
                    awaitResponse,
                    Fiber.join(idleFiber).pipe(
                      Effect.map((response) => Option.some({ response, provisional: true })),
                    ),
                  ).pipe(Effect.ensuring(Fiber.interrupt(idleFiber).pipe(Effect.ignore)));
                })
              : awaitResponse;
          const loaded = yield* loadOrReplayIdle.pipe(
            Effect.timeoutOption(sessionLoadTimeout),
            Effect.flatMap((result) =>
              Effect.fromOption(
                Option.flatten(result),
                () =>
                  new EffectAcpErrors.AcpTransportError({
                    operation: "call-rpc",
                    method: "session/load",
                    detail: "session/load timed out waiting for RPC response or replay idle gap",
                    cause: undefined,
                  }),
              ),
            ),
            Effect.onExit((exit) =>
              Exit.isSuccess(exit) && exit.value.provisional
                ? Effect.void
                : Fiber.interrupt(responseFiber).pipe(Effect.ignore),
            ),
            Effect.tap(({ response }) =>
              logRequest({
                method: "session/load",
                payload: loadPayload,
                status: "succeeded",
                result: response,
              }),
            ),
            Effect.onError((cause) =>
              logRequest({
                method: "session/load",
                payload: loadPayload,
                status: "failed",
                cause,
              }),
            ),
          );

          const gate = yield* Ref.get(sessionLoadGateRef);
          const candidateConfigOptions = Option.isSome(gate)
            ? gate.value.candidateConfigOptions
            : undefined;
          const response =
            loaded.response.configOptions == null && candidateConfigOptions !== undefined
              ? { ...loaded.response, configOptions: candidateConfigOptions }
              : loaded.response;
          if (loaded.provisional) {
            yield* Ref.set(
              lateSessionLoadRef,
              Option.some({ payload: loadPayload, provisional: response, response: responseFiber }),
            );
          }
          return response;
        }).pipe(Effect.ensuring(Ref.set(sessionLoadGateRef, Option.none())));
      }),
    );
  return {
    adoptSession,
    cancelLateSessionLoad,
    followLateSessionLoad,
    runLoadSessionWithReplayIdle,
  };
};

export type AcpRuntimeSessionLoad = ReturnType<typeof makeAcpRuntimeSessionLoad>;
