import * as Effect from "effect/Effect";
import { isDeliveredProviderTurn } from "@mp-lb/simplcode-contracts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStart } from "./turnStartState.ts";

/** Whether Codex rejected the native thread's persisted history on the run before this one. */
export const makeHasRejectedNativeHistory = (ctx: TurnStartContext) => {
  const { projectionStore } = ctx;
  return Effect.fnUntraced(function* (turnStart: TurnStart) {
    const { input, projection, run, providerThread, session } = turnStart;
    if (session.driver !== "codex") return false;
    const acceptedAttemptIds = new Set(
      projection.providerTurns
        .filter(isDeliveredProviderTurn)
        .map((turn) => turn.runAttemptId),
    );
    const previous = projection.runs.findLast(
      (source) =>
        source.providerThreadId === providerThread.id &&
        source.ordinal < run.ordinal &&
        source.activeAttemptId !== null &&
        acceptedAttemptIds.has(source.activeAttemptId),
    );
    if (
      previous === undefined ||
      (previous.status !== "failed" &&
        previous.status !== "interrupted" &&
        previous.status !== "cancelled")
    )
      return false;
    const previousAttempt = projection.attempts.find(
      (source) => source.id === previous.activeAttemptId,
    );
    if (previousAttempt === undefined) return false;
    if (previousAttempt.nativeThreadId !== undefined) {
      if (previousAttempt.nativeThreadId !== providerThread.nativeThreadRef?.nativeId)
        return false;
    } else if (
      projection.contextHandoffs.some(
        (handoff) =>
          handoff.toProviderThreadId === providerThread.id &&
          handoff.strategy === "full_thread_summary" &&
          handoff.delivery?.nativeThreadId === providerThread.nativeThreadRef?.nativeId &&
          handoff.coveredRunOrdinals.to >= previous.ordinal,
      )
    )
      return false;
    // The native resume RPC can succeed while persisted input still rejects every turn.
    return (yield* projectionStore.getTurnStartHistory(input.threadId, [previous.id])).some(
      (item) =>
        item.type === "error" &&
        item.nodeId === previous.rootNodeId &&
        item.failure.code === "invalid_encrypted_content",
    );
  });
};
