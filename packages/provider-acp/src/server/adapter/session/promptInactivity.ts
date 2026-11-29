import * as Clock from "effect/Clock";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Scope from "effect/Scope";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import type { ActiveAcpTurn } from "../sessionState.ts";
import { acpSubagentStatusBlocksTurnSettlement } from "../subagents.ts";
import { toolStatus } from "../tools.ts";
import {
  ACP_HOST_SLEEP_TOLERANCE_MILLIS,
  ACP_PROMPT_INACTIVITY_SLICE_MILLIS,
  PROMPT_OUTCOME_CHECK_TIMEOUT,
} from "../constants.ts";
import type { PromptOutcomeCheck } from "../prompts.ts";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionTransport } from "./transport.ts";
import type { AcpSessionTurns } from "./turns.ts";
import type { AcpSessionApprovals } from "./approvals.ts";

/** Retiring prompts that stop producing output. */
export const makeAcpSessionPromptInactivity = (
  ctx: AcpSessionInput
    & AcpSessionState
    & AcpSessionTransport
    & AcpSessionTurns
    & AcpSessionApprovals,
) => {
  const {
    activeTurn,
    advanceRuntimeCallbackGeneration,
    cancelPendingRuntimeRequests,
    driver,
    finalizeTurn,
    flavor,
    input,
    openAgentRequestsCell,
    pendingRuntimeRequests,
    quarantineNativeTransportAtGeneration,
    runRuntimeCallbackAtGeneration,
    runtimeRestartRequired,
    runtimeScopeCell,
    runtimeTransitionPermit,
    terminalizeOpenForegroundTools,
  } = ctx;
  const promptInactivityPaused = Effect.fn("AcpAdapter.promptInactivityPaused")(function* (
    context: ActiveAcpTurn,
  ) {
    if (openAgentRequestsCell.value.size > 0) return true;
    if ((yield* Ref.get(pendingRuntimeRequests)).size > 0) return true;
    for (const tool of context.tools.values()) {
      const status = toolStatus(tool.status);
      if (status === "pending" || status === "running" || status === "waiting") return true;
    }
    for (const subagent of context.subagents.values()) {
      if (acpSubagentStatusBlocksTurnSettlement(subagent.task.status)) return true;
    }
    return false;
  });

  /**
   * Holds the transition permit from the deadline check through process teardown,
   * so Stop and the next turn see either a running prompt or a replaced runtime.
   */
  const retireInactivePrompt = Effect.fn("AcpAdapter.retireInactivePrompt")(function* (
    context: ActiveAcpTurn,
    generation: number,
    timeoutMillis: number,
    checkPromptOutcome: PromptOutcomeCheck | undefined,
  ) {
    const retired = yield* runRuntimeCallbackAtGeneration(
      generation,
      Effect.gen(function* () {
        if (context.finalized || context.interrupted) return "done" as const;
        if ((yield* Ref.get(activeTurn)) !== context) return "done" as const;
        if (yield* Deferred.isDone(context.promptWireSettled)) return "done" as const;
        const now = yield* Clock.currentTimeMillis;
        if (context.lastProgressAt + timeoutMillis > now) return "rearm" as const;
        if (yield* promptInactivityPaused(context)) {
          context.lastProgressAt = now;
          return "rearm" as const;
        }
        context.inactivityWatchdog = undefined;
        openAgentRequestsCell.value.clear();
        yield* quarantineNativeTransportAtGeneration(generation);
        yield* advanceRuntimeCallbackGeneration;
        yield* Ref.set(runtimeRestartRequired, true);
        yield* cancelPendingRuntimeRequests();
        yield* terminalizeOpenForegroundTools(context, "failed");
        // Bounded: it runs under the transition permit that Stop and the next turn wait on.
        const recorded =
          checkPromptOutcome === undefined
            ? undefined
            : yield* checkPromptOutcome({ stopReason: "end_turn" }, { retired: true }).pipe(
                Effect.timeout(PROMPT_OUTCOME_CHECK_TIMEOUT),
                Effect.catchCause((cause) =>
                  Effect.logError("failed to check a silent ACP prompt's outcome", {
                    driver,
                    cause,
                  }).pipe(Effect.as(undefined)),
                ),
              );
        const minutes = Math.max(1, Math.round(timeoutMillis / 60_000));
        yield* finalizeTurn(
          context,
          "failed",
          recorded?.failure ??
            makeProviderFailure({
              class: "provider_error",
              message: `${flavor.runtimeHarness ?? driver} sent nothing for ${minutes} ${minutes === 1 ? "minute" : "minutes"}, so Simplcode stopped the turn and restarted the agent. Send a message to continue.`,
            }),
          recorded === undefined
            ? undefined
            : { threadDisposition: recorded.threadDisposition },
        );
        return "retired" as const;
      }),
    );
    if (Option.isNone(retired) || retired.value !== "retired") {
      return Option.getOrElse(retired, () => "done" as const);
    }
    yield* Effect.logWarning("provider.acp-prompt-inactive", {
      driver,
      providerSessionId: input.providerSessionId,
      providerTurnId: context.providerTurnId,
      timeoutMillis,
    });
    if (runtimeScopeCell.value !== undefined) {
      yield* Scope.close(runtimeScopeCell.value, Exit.void).pipe(Effect.ignore);
    }
    return "retired" as const;
  });

  const watchPromptInactivity = Effect.fn("AcpAdapter.watchPromptInactivity")(function* (
    context: ActiveAcpTurn,
    generation: number,
    timeoutMillis: number,
    checkPromptOutcome: PromptOutcomeCheck | undefined,
  ) {
    yield* Deferred.await(context.promptDispatched);
    context.lastProgressAt = yield* Clock.currentTimeMillis;
    while (true) {
      const sliceStartedAt = yield* Clock.currentTimeMillis;
      const remaining = context.lastProgressAt + timeoutMillis - sliceStartedAt;
      if (remaining > 0) {
        const slice = Math.min(remaining, ACP_PROMPT_INACTIVITY_SLICE_MILLIS);
        yield* Effect.sleep(Duration.millis(slice));
        // Host sleep is not agent silence. Timers either fire late on wake (macOS, Windows)
        // or pause while the wall clock jumps (Linux); both overrun a short slice.
        const now = yield* Clock.currentTimeMillis;
        if (now - sliceStartedAt > slice + ACP_HOST_SLEEP_TOLERANCE_MILLIS) {
          context.lastProgressAt = now;
        }
        continue;
      }
      const outcome = yield* runtimeTransitionPermit.withPermit(
        retireInactivePrompt(context, generation, timeoutMillis, checkPromptOutcome),
      );
      if (outcome !== "rearm") return;
    }
  });
  return { promptInactivityPaused, retireInactivePrompt, watchPromptInactivity };
};

export type AcpSessionPromptInactivity = ReturnType<typeof makeAcpSessionPromptInactivity>;
