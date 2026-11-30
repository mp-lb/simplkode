import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { historicalMessage } from "@mp-lb/simplcode-provider-core/server/handoffBudget";
import { isSlashCommandMessage } from "../../providerSessions/ContextHandoffDelivery.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { HandoffContext } from "./handoffContextForThread.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * Prepares a handoff of the history of earlier runs the provider thread missed, and the images
 * those runs' prompts carried.
 */
export const makePrepareRetryHandoff = (ctx: TurnStartContext) => {
  const { contextHandoffService, projectionStore } = ctx;
  return Effect.fn("ProviderTurnStartService.prepareRetryHandoff")(function* (
    turnStart: TurnStart,
    context: HandoffContext,
    resumeFellBack: boolean,
  ) {
    const { input, projection, run, providerThread } = turnStart;
    const { missedRunIds, coveredItemIds, missedRuns, acceptedAttempts } = context;
    const missedHistory =
      missedRunIds.size === 0
        ? []
        : (yield* projectionStore.getTurnStartHistory(input.threadId, [
            ...missedRunIds,
          ])).filter((item) => item.runId !== null && missedRunIds.has(item.runId));
    const missedItems = missedHistory.filter(
      (item) => !coveredItemIds.has(item.id) && historicalMessage(item) !== null,
    );
    // The resume fallback summary already covers every earlier run in order. A
    // retry copy after it would rank older missed requests as the newest history.
    const handoffs =
      missedItems.length === 0 || resumeFellBack
        ? []
        : [
            yield* contextHandoffService.prepareProviderHandoff({
              threadId: projection.thread.id,
              targetRunId: run.id,
              fromProviderThreadIds: [providerThread.id],
              toProviderThreadId: providerThread.id,
              fromProviderInstanceId: run.providerInstanceId,
              toProviderInstanceId: run.providerInstanceId,
              coveredRunOrdinals: {
                from: missedRuns[0]!.ordinal,
                to: missedRuns.at(-1)!.ordinal,
              },
              strategy: "delta_since_target_last_seen",
              items: missedItems,
              runs: projection.runs,
              createdAt: yield* DateTime.now,
            }),
          ];
    // History delivery (inline or injected) is text only, so missed images ride on prompts
    // until a later run's is accepted. Slash command starts carry none. A missed run's
    // own accepted attempt predates its unsent steering input, so it does not count.
    const runsById = new Map(projection.runs.map((source) => [source.id, source]));
    const messagesById = new Map(projection.messages.map((message) => [message.id, message]));
    let lastPromptOrdinal = 0;
    for (const attempt of acceptedAttempts) {
      if (missedRunIds.has(attempt.runId)) continue;
      const source = runsById.get(attempt.runId);
      if (source === undefined) continue;
      const message = messagesById.get(source.userMessageId);
      if (message !== undefined && isSlashCommandMessage(message)) continue;
      lastPromptOrdinal = Math.max(lastPromptOrdinal, source.ordinal);
    }
    const attachments = missedHistory.flatMap((item) =>
      item.type === "user_message" &&
      item.runId !== null &&
      (runsById.get(item.runId)?.ordinal ?? 0) > lastPromptOrdinal
        ? item.attachments
        : [],
    );
    return { handoffs, attachments };
  });
};

export type RetryHandoff = Effect.Success<ReturnType<ReturnType<typeof makePrepareRetryHandoff>>>;
