import * as Effect from "effect/Effect";
import type { ProviderThread } from "@mp-lb/simplcode-contracts";
import { deliverContextHandoffs } from "../../providerSessions/ContextHandoffDelivery.ts";
import type { makeHandoffContextForThread } from "./handoffContextForThread.ts";
import type { LoadedProviderThread } from "./loadedProviderThread.ts";
import type { PendingWorkGuard } from "./pendingWorkGuard.ts";
import type { CachedRecoveryHandoff } from "./prepareRecoveryHandoff.ts";
import type { makePrepareRetryHandoff } from "./prepareRetryHandoff.ts";
import type { TurnStart } from "./turnStartState.ts";
import { withRecoveryHandoff } from "./withRecoveryHandoff.ts";

type HandoffContextForThread = ReturnType<typeof makeHandoffContextForThread>;
type PrepareRetryHandoff = ReturnType<typeof makePrepareRetryHandoff>;

/**
 * Checks that a resumed native thread has room for the run's pending context. Returns `done` with
 * the loaded thread when the start keeps it (or stops), and `continue` when it should fall back to
 * a fresh native session holding a recovery summary.
 */
export const makeFitResumedThread = (modules: {
  readonly handoffContextForThread: HandoffContextForThread;
  readonly prepareRetryHandoff: PrepareRetryHandoff;
}) => {
  const { handoffContextForThread, prepareRetryHandoff } = modules;
  return Effect.fnUntraced(function* (
    turnStart: TurnStart,
    resumedThread: ProviderThread,
    recoveryHandoff: CachedRecoveryHandoff,
    pendingWork: PendingWorkGuard,
  ) {
    const { run, providerThread, handoffs, slashCommand } = turnStart;
    const { hasPendingWork, failForPendingWork } = pendingWork;
    const context = handoffContextForThread(turnStart, resumedThread);
    context.budget = yield* Effect.cached(context.budget);
    const resumedHandoffContext = context;
    const resumedRetryHandoff = yield* prepareRetryHandoff(turnStart, context, false);
    const resumedLoad = (loaded: ProviderThread): LoadedProviderThread => ({
      providerThread: loaded,
      effectiveHandoffs: handoffs,
      resumeFellBack: false,
      recoveryTurnItem: undefined,
      resumedHandoffContext,
      resumedRetryHandoff,
    });
    const fits = yield* deliverContextHandoffs({
      handoffs: [...handoffs, ...resumedRetryHandoff.handoffs],
      providerThread: { ...resumedThread, id: providerThread.id },
      budget: context.budget,
      deferInline: slashCommand,
      alreadyDeliveredItemIds: context.deliveredItemIds,
      persist: () => Effect.void,
    }).pipe(
      Effect.as(true),
      Effect.catchTags({ ContextHandoffBudgetError: () => Effect.succeed(false) }),
    );
    if (fits) return { type: "done", value: resumedLoad(resumedThread) } as const;
    const freshThread = { ...resumedThread, nativeThreadRef: null };
    const freshContext = handoffContextForThread(turnStart, freshThread);
    const { handoff } = yield* recoveryHandoff;
    const fitsFresh = yield* deliverContextHandoffs({
      handoffs: withRecoveryHandoff(handoffs, run.id, handoff),
      providerThread: freshThread,
      budget: freshContext.budget,
      alreadyDeliveredItemIds: freshContext.deliveredItemIds,
      persist: () => Effect.void,
    }).pipe(
      Effect.as(true),
      Effect.catchTags({ ContextHandoffBudgetError: () => Effect.succeed(false) }),
    );
    if (!fitsFresh) return { type: "done", value: resumedLoad(resumedThread) } as const;
    if (yield* hasPendingWork(resumedThread)) {
      const loaded = yield* failForPendingWork;
      return {
        type: "done",
        value: loaded === undefined ? undefined : resumedLoad(loaded),
      } as const;
    }
    return { type: "continue" } as const;
  });
};
