import type { ThreadProjection } from "@mp-lb/simplkode-contracts";

const settledStatuses: ReadonlySet<string> = new Set([
  "completed",
  "interrupted",
  "failed",
  "cancelled",
  "rolled_back",
]);

/** Where a rewind stands: still going, done, or failed with the engine's reason. */
export type RewindProgress =
  | { readonly _tag: "pending" }
  | { readonly _tag: "done" }
  | { readonly _tag: "failed"; readonly message: string };

/**
 * The run that shows a rewind to `turn` went through, as T3 Code's
 * `waitForRevertedMessage` picks it: the latest settled run after `turn`,
 * which the rewind marks rolled back. A run already rolled back counts, so
 * a retried rewind finds the one it made.
 */
export const rewindWitness = (projection: ThreadProjection, turn: number) =>
  projection.runs.reduce<ThreadProjection["runs"][number] | undefined>(
    (latest, run) =>
      run.ordinal <= turn || !settledStatuses.has(run.status)
        ? latest
        : latest === undefined || run.ordinal > latest.ordinal
          ? run
          : latest,
    undefined,
  );

/** How the rewind `requestId` stands, judged by its `witnessId` run. */
export const rewindProgress = (
  projection: ThreadProjection,
  requestId: string,
  witnessId: string,
): RewindProgress => {
  const failure = projection.thread.rollbackFailure;
  if (failure?.requestId === requestId)
    return { _tag: "failed", message: failure.message };
  const witness = projection.runs.find((run) => run.id === witnessId);
  return witness?.status === "rolled_back"
    ? { _tag: "done" }
    : { _tag: "pending" };
};
