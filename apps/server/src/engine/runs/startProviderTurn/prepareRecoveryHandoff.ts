import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import { contextBoundaryOrdinal } from "../../providerSessions/contextBoundary.ts";
import type { TurnStartContext } from "../turnStartContext.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * Prepares a full summary of the thread since its context boundary, for a fresh native session
 * that holds none of it.
 */
export const makePrepareRecoveryHandoff = (ctx: TurnStartContext) => {
  const { contextHandoffService, projectionStore } = ctx;
  return Effect.fn("ProviderTurnStartService.prepareRecoveryHandoff")(function* (
    turnStart: TurnStart,
  ) {
    const { input, projection, run, providerThread } = turnStart;
    const createdAt = yield* DateTime.now;
    const history = yield* projectionStore.getTurnStartHistory(input.threadId);
    const boundary = contextBoundaryOrdinal({ runs: projection.runs, turnItems: history });
    const from = Math.max(1, boundary);
    const handoff = yield* contextHandoffService.prepareProviderHandoff({
      threadId: projection.thread.id,
      targetRunId: run.id,
      fromProviderThreadIds: [providerThread.id],
      toProviderThreadId: providerThread.id,
      fromProviderInstanceId: providerThread.providerInstanceId,
      toProviderInstanceId: run.providerInstanceId,
      coveredRunOrdinals: { from, to: Math.max(from, run.ordinal - 1) },
      strategy: "full_thread_summary",
      runs: projection.runs,
      items: [
        ...history.filter((item) =>
          item.runId === null
            ? boundary === 0
            : projection.runs.some(
                (source) =>
                  source.id === item.runId &&
                  source.ordinal >= boundary &&
                  source.ordinal < run.ordinal &&
                  source.status !== "rolled_back",
              ),
        ),
      ],
      createdAt,
    });
    return { handoff, createdAt };
  });
};

type PrepareRecoveryHandoff = ReturnType<ReturnType<typeof makePrepareRecoveryHandoff>>;

/** A start's recovery handoff, prepared at most once. */
export type CachedRecoveryHandoff = Effect.Effect<
  Effect.Success<PrepareRecoveryHandoff>,
  Effect.Error<PrepareRecoveryHandoff>
>;
