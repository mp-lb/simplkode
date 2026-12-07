import * as Effect from "effect/Effect";
import { modelSelectionsEqual } from "@mp-lb/simplkode-shared/model";
import { isDeliveredProviderTurn, type ProviderThread } from "@mp-lb/simplkode-contracts";
import {
  attachmentTokenAllowance,
  contextUsageForHandoff,
  estimateTextTokens,
  handoffBudget,
  historicalMessage,
  latestNativeContextUsage,
} from "@mp-lb/simplkode-provider-core/server/handoffBudget";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * What a provider thread already holds of this thread's history, the runs it missed, and the
 * context budget for delivering the rest.
 */
export const makeHandoffContextForThread = (ctx: TurnStartContext) => {
  const { projectionStore } = ctx;
  return (turnStart: TurnStart, loadedProviderThread: ProviderThread) => {
    const { input, projection, run, providerThread, providerMessage } = turnStart;
    const { session, resolvedRuntimePolicy, tokenCap, restartNote, userText } = turnStart;
    const measuredContext = latestNativeContextUsage(projection, providerThread);
    const previousSelection =
      measuredContext?.modelSelection ??
      projection.runs.findLast(
        (source) =>
          source.ordinal < run.ordinal &&
          source.startedAt !== null &&
          source.providerThreadId === providerThread.id,
      )?.modelSelection;
    const sameSelection =
      previousSelection === undefined ||
      modelSelectionsEqual(previousSelection, run.modelSelection);
    const sameNativeThread =
      loadedProviderThread.nativeThreadRef?.nativeId ===
      providerThread.nativeThreadRef?.nativeId;
    const threadUsage = loadedProviderThread.contextUsage ?? providerThread.contextUsage;
    const previousUsage = measuredContext
      ? { ...threadUsage, ...measuredContext.usage }
      : threadUsage;
    const reuseTelemetry =
      sameSelection ||
      (previousSelection !== undefined &&
        session.canReuseContextUsage?.(previousSelection, run.modelSelection) === true);
    const knownModelWindow = session.getModelContextWindow?.(
      run.modelSelection,
      resolvedRuntimePolicy.cwd,
    );
    const handoffUsage = contextUsageForHandoff({
      sameNativeThread,
      sameSelection,
      reuseTelemetry,
      previousUsage,
      knownModelWindow,
    });
    const settledHandoffs = projection.contextHandoffs.filter(
      (handoff) =>
        handoff.toProviderThreadId === providerThread.id &&
        handoff.delivery?.nativeThreadId === loadedProviderThread.nativeThreadRef?.nativeId &&
        handoff.delivery?.status !== "pending",
    );
    const deliveredItemIds = new Set(
      settledHandoffs.flatMap((handoff) => handoff.delivery?.itemIds ?? []),
    );
    const coveredItemIds = new Set([
      ...deliveredItemIds,
      ...settledHandoffs.flatMap((handoff) => handoff.delivery?.omittedItemIds ?? []),
    ]);
    const deliveredAttemptIds = new Set(
      projection.providerTurns.filter(isDeliveredProviderTurn).map((turn) => turn.runAttemptId),
    );
    const droppedAttemptIds = new Set(
      projection.providerTurns
        .filter((turn) => !isDeliveredProviderTurn(turn))
        .map((turn) => turn.runAttemptId),
    );
    const acceptedAttempts = projection.attempts.filter(
      (source) =>
        source.providerThreadId === providerThread.id && deliveredAttemptIds.has(source.id),
    );
    const nativeInputRunIds = new Set(
      acceptedAttempts
        .filter(
          (source) =>
            source.nativeThreadId !== undefined &&
            source.nativeThreadId === loadedProviderThread.nativeThreadRef?.nativeId,
        )
        .map((source) => source.runId),
    );
    const legacyInputRunIds = new Set(
      acceptedAttempts
        .filter((source) => source.nativeThreadId === undefined)
        .map((source) => source.runId),
    );
    const legacyRecoveredRunIds = new Set(
      projection.runs
        .filter(
          (source) =>
            source.providerThreadId === providerThread.id &&
            settledHandoffs.some(
              (handoff) =>
                handoff.strategy === "full_thread_summary" &&
                handoff.fromProviderThreadIds.includes(providerThread.id) &&
                source.ordinal >= handoff.coveredRunOrdinals.from &&
                source.ordinal <= handoff.coveredRunOrdinals.to,
            ),
        )
        .map((source) => source.id),
    );
    // Row identity survives recovery; only accepted native input and delivered history occupy the new session.
    const nativeContextEstimate = Effect.gen(function* () {
      return sameNativeThread
        ? (yield* projectionStore.getTurnStartHistory(input.threadId)).reduce((sum, item) => {
            const acceptedNatively =
              item.providerThreadId === providerThread.id &&
              item.runId !== null &&
              (nativeInputRunIds.has(item.runId) ||
                (legacyInputRunIds.has(item.runId) &&
                  !coveredItemIds.has(item.id) &&
                  !legacyRecoveredRunIds.has(item.runId)));
            if (item.runId === run.id || (!acceptedNatively && !deliveredItemIds.has(item.id)))
              return sum;
            const historical = historicalMessage(item);
            const nativeAttachments =
              item.type === "user_message" && acceptedNatively
                ? attachmentTokenAllowance(item.attachments)
                : 0;
            return (
              sum +
              (historical === null ? 0 : estimateTextTokens(historical.text)) +
              nativeAttachments
            );
          }, 0)
        : 0;
    });
    const modelContextWindow =
      knownModelWindow ??
      (handoffUsage !== null || reuseTelemetry ? previousUsage?.maxTokens : undefined);
    const budgetProviderThread = {
      ...loadedProviderThread,
      contextUsage: handoffUsage,
    };
    const missedRuns = projection.runs.filter(
      (source) =>
        source.ordinal < run.ordinal &&
        source.providerThreadId === providerThread.id &&
        (source.status === "failed" ||
          source.status === "interrupted" ||
          (source.status === "cancelled" && droppedAttemptIds.has(source.activeAttemptId))) &&
        !deliveredAttemptIds.has(source.activeAttemptId),
    );
    const missedRunIds = new Set(missedRuns.map((source) => source.id));
    return {
      sameNativeThread,
      handoffUsage,
      deliveredItemIds,
      coveredItemIds,
      acceptedAttempts,
      nativeInputRunIds,
      legacyInputRunIds,
      missedRuns,
      missedRunIds,
      budget: Effect.gen(function* () {
        return handoffBudget({
          tokenCap,
          modelContextWindow,
          userText: restartNote === "" ? userText : `${restartNote}\n\n${userText}`,
          attachments: providerMessage.attachments,
          providerThread: budgetProviderThread,
          nativeContextEstimate:
            budgetProviderThread.contextUsage?.usedTokens === undefined
              ? yield* nativeContextEstimate
              : 0,
        });
      }),
    };
  };
};

export type HandoffContext = ReturnType<ReturnType<typeof makeHandoffContextForThread>>;
