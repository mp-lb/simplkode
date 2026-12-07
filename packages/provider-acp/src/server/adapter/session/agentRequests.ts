import * as Clock from "effect/Clock";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import { ACP_PROMPT_ACTIVITY_UPDATES } from "../constants.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionBackgroundWork } from "./backgroundWork.ts";
import type { AcpSessionWakes } from "./wakes.ts";
import type { AcpSessionIdle } from "./idle.ts";

/** Requests the agent makes: the turn they belong to, and prompt progress while they are open. */
export const makeAcpSessionAgentRequests = (
  ctx: AcpSessionInput
    & AcpSessionState
    & AcpSessionTransport
    & AcpSessionBackgroundWork
    & AcpSessionWakes
    & AcpSessionIdle,
) => {
  const {
    activeSessionId,
    activeTurn,
    agentRequests,
    flavor,
    followsAgentWorkStateCell,
    offerContinuationRun,
    openAgentRequestsCell,
    postSettleContinuationEnabledCell,
    promptInactivityTimeoutMillis,
    rearmDeferredFinalize,
    runRuntimeCallbackAtGeneration,
    settleIdleWork,
    stoppedRunQuarantine,
    turnAttachedCell,
  } = ctx;
  const notePromptProgress =
    /* Provider events include streaming deltas; avoid a span for each update. */
    Effect.fnUntraced(function* (notification?: EffectAcpSchema.SessionNotification) {
      if (
        promptInactivityTimeoutMillis === undefined &&
        flavor.postSettleCommandHold === undefined
      ) {
        return;
      }
      if (
        notification !== undefined &&
        !ACP_PROMPT_ACTIVITY_UPDATES.has(notification.update.sessionUpdate)
      ) {
        return;
      }
      const context = yield* Ref.get(activeTurn);
      if (
        context === null ||
        (notification !== undefined &&
          notification.sessionId !== context.nativeThreadId &&
          !context.subagentsBySessionId.has(notification.sessionId))
      ) {
        return;
      }
      context.lastProgressAt = yield* Clock.currentTimeMillis;
    });
  const closeAgentRequest = (agentRequests: Set<string>, requestId: string) =>
    Effect.suspend(() =>
      agentRequests.delete(requestId) && agentRequests === openAgentRequestsCell.value
        ? notePromptProgress()
        : Effect.void,
    );

  const awaitRequestTurn = Effect.fnUntraced(function* (generation: number) {
    if (
      !followsAgentWorkStateCell.value &&
      !(postSettleContinuationEnabledCell.value && flavor.wakeOnDetachedRequest)
    )
      return true;
    while (true) {
      const waiting = yield* runRuntimeCallbackAtGeneration(
        generation,
        Effect.gen(function* () {
          if (yield* Ref.get(stoppedRunQuarantine)) return false;
          if ((yield* Ref.get(activeTurn)) !== null) return null;
          const sessionId = yield* Ref.get(activeSessionId);
          if (sessionId !== null) yield* offerContinuationRun(sessionId);
          return turnAttachedCell.value;
        }),
      );
      if (Option.isNone(waiting)) return yield* Effect.never;
      if (waiting.value === false) return false;
      if (waiting.value === null) return true;
      if (!(yield* Deferred.await(waiting.value))) return false;
    }
  });

  const holdingAgentRequest =
    (generation: number) =>
    <A, E, R>(effect: Effect.Effect<A, E, R>) =>
      Effect.suspend(() =>
        !followsAgentWorkStateCell.value &&
        !(postSettleContinuationEnabledCell.value && flavor.wakeOnDetachedRequest)
          ? effect
          : Effect.acquireUseRelease(
              runRuntimeCallbackAtGeneration(
                generation,
                Effect.sync(() => {
                  const token = {};
                  agentRequests.add(token);
                  return token;
                }),
              ),
              (token) => (Option.isNone(token) ? Effect.never : effect),
              (token) =>
                runRuntimeCallbackAtGeneration(
                  generation,
                  Effect.gen(function* () {
                    if (Option.isSome(token)) agentRequests.delete(token.value);
                    const context = yield* Ref.get(activeTurn);
                    if (context !== null) yield* settleIdleWork(context);
                    if (context !== null && flavor.wakeOnDetachedRequest) {
                      // The agent goes on with its reply once the request is answered.
                      if (flavor.replyEndsWithUsageUpdate === true) context.replyOpen = true;
                      yield* rearmDeferredFinalize(context);
                    }
                  }),
                ).pipe(Effect.asVoid),
            ),
      );
  return { notePromptProgress, closeAgentRequest, awaitRequestTurn, holdingAgentRequest };
};

export type AcpSessionAgentRequests = ReturnType<typeof makeAcpSessionAgentRequests>;
