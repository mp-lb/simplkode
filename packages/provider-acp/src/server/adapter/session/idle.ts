import * as Effect from "effect/Effect";
import * as EffectAcpErrors from "@mp-lb/simplcode-effect-acp/errors";
import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { acpUnfinishedStopMessage } from "../prompts.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionTurns } from "./turns.ts";

/** Settling work the agent reports when it goes idle. */
export const makeAcpSessionIdle = (ctx: AcpSessionInput & AcpSessionState & AcpSessionTurns) => {
  const {
    agentRequests,
    agentWorkCell,
    finalizeTurn,
    flavor,
    followsAgentWorkStateCell,
    pendingStopCloseTurnCell,
    terminalizeOpenForegroundTools,
  } = ctx;
  const idleErrorFailure = (error: EffectAcpSchema.PromptResponse["error"]) =>
    flavor.promptFailure?.(
      new EffectAcpErrors.AcpRequestError({
        code: error?.code ?? -32603,
        errorMessage: error?.message ?? "Provider turn failed.",
        ...(error?.data === undefined ? {} : { data: error.data }),
      }),
    ) ??
    makeProviderFailure({
      message: error?.message,
      code: error == null ? null : String(error.code),
      class: "provider_error",
    });

  const stopReasonFailure = (
    stopReason: EffectAcpSchema.StopReason | null | undefined,
    error: EffectAcpSchema.PromptResponse["error"],
  ) => {
    if (stopReason === "error") return idleErrorFailure(error);
    const message = acpUnfinishedStopMessage(stopReason);
    return message === undefined
      ? undefined
      : makeProviderFailure({ message, code: stopReason, class: "provider_error" });
  };

  const settleIdleWork = Effect.fnUntraced(function* (
    context: ActiveAcpTurn,
  ): Effect.fn.Return<void> {
    if (
      !followsAgentWorkStateCell.value ||
      context.finalized ||
      (!context.workAccepted && !context.interrupted) ||
      agentWorkCell.value?.state !== "idle" ||
      agentRequests.size > 0
    )
      return;
    const work = agentWorkCell.value;
    // Native close sends cancelled idle before acknowledging the user's Stop.
    if (work.stopReason === "cancelled" && pendingStopCloseTurnCell.value === context) {
      context.interrupted = true;
    }
    const failure = context.interrupted
      ? undefined
      : stopReasonFailure(work.stopReason, work.error);
    if (failure !== undefined) yield* terminalizeOpenForegroundTools(context, "failed");
    yield* finalizeTurn(
      context,
      failure !== undefined
        ? "failed"
        : work.stopReason === "cancelled"
          ? "cancelled"
          : "completed",
      failure,
    );
  });
  return { idleErrorFailure, stopReasonFailure, settleIdleWork };
};

export type AcpSessionIdle = ReturnType<typeof makeAcpSessionIdle>;
