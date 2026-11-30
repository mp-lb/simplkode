import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { ContextHandoff, TurnItem } from "@mp-lb/simplcode-contracts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStart } from "./turnStartState.ts";

/** Builds the turn item showing a recovery summary, at the run's start position. */
export const makeRecoveryTurnItem = (ctx: TurnStartContext) => {
  const { idAllocator, turnItemPositions } = ctx;
  return Effect.fnUntraced(function* (
    turnStart: TurnStart,
    handoff: ContextHandoff,
    createdAt: DateTime.Utc,
  ) {
    const { input, projection, run, rootNode, providerThread } = turnStart;
    const { runId } = input;
    const previousRun = projection.runs.findLast(
      (candidate) =>
        candidate.providerThreadId === providerThread.id &&
        candidate.ordinal < run.ordinal &&
        candidate.startedAt !== null,
    );
    // Stable per run so a retried start reuses the reserved run-start position.
    const handoffTurnItemId = idAllocator.derive.runSignalTurnItem({
      runId,
      signal: "resume-fallback-handoff",
    });
    const handoffTurnItem: TurnItem = {
      id: handoffTurnItemId,
      threadId: projection.thread.id,
      runId,
      nodeId: rootNode.id,
      providerThreadId: providerThread.id,
      providerTurnId: null,
      nativeItemRef: null,
      parentItemId: null,
      // The summary is delivered ahead of this run's own handoffs and message.
      ordinal: yield* turnItemPositions.allocate({
        threadId: projection.thread.id,
        turnItemId: handoffTurnItemId,
        runId,
        runOrdinal: run.ordinal,
        placement: "run_start",
      }),
      status: "completed",
      title: "Recovered context",
      startedAt: createdAt,
      completedAt: createdAt,
      updatedAt: createdAt,
      type: "handoff",
      contextHandoffId: handoff.id,
      fromProviderThreadIds: handoff.fromProviderThreadIds,
      toProviderThreadId: handoff.toProviderThreadId,
      fromProviderInstanceIds: [providerThread.providerInstanceId],
      toProviderInstanceId: run.providerInstanceId,
      fromModelSelections: previousRun === undefined ? [] : [previousRun.modelSelection],
      toModel: run.modelSelection.model,
      strategy: handoff.strategy,
      summary: handoff.summaryText,
    };
    return handoffTurnItem;
  });
};
