import type { FeedState } from "@mp-lb/simplkode-sessions";
import type {
  ProviderTurn as OrchestrationV2ProviderTurn,
  RunAttemptId,
  RunId,
} from "@mp-lb/simplkode-contracts";
import { findRevertCheckpoint } from "~/client-runtime/state/threadCheckpoints";
import { type SessionPhase } from "../types";

// Modified from T3 Code: whether the timeline shows the session working, and
// where its messages can rewind to, read from the feed state. The rest of the
// chat view's logic (the composer, drafts, sending, previews) is not ported.
// A rewind to the first run after a provider switch is cut with handoffs.

export function deriveTimelineWorking(input: {
  readonly phase: SessionPhase;
  readonly isSendBusy: boolean;
  readonly isCompacting: boolean;
  readonly runlessWorkStartedAt: string | null;
}): boolean {
  return (
    input.phase === "connecting" ||
    input.phase === "running" ||
    input.isSendBusy ||
    input.isCompacting ||
    input.runlessWorkStartedAt !== null
  );
}

export function hasThreadStartCheckpoint(
  projection: Pick<FeedState, "checkpoints"> | null,
  hasMoreHistory: boolean,
) {
  if (!projection || !findRevertCheckpoint(projection, 0)) return false;
  return !hasMoreHistory;
}

/** A visible predecessor pins a rewind through its provider turn. */
export function deriveAvailableRevertTurnCounts(
  projection: Pick<
    FeedState,
    "thread" | "providerThreads" | "checkpoints" | "attempts" | "providerTurns" | "runs"
  > | null,
) {
  const available = new Map<RunId | null, number>();
  const providerThread = projection?.providerThreads.find(
    (candidate) => candidate.id === projection.thread.activeProviderThreadId,
  );
  if (
    !providerThread?.providerSessionId ||
    providerThread.providerInstanceId !== projection?.thread.modelSelection.instanceId
  )
    return available;
  available.set(null, 0);
  const captured = new Set(
    projection.checkpoints.flatMap((checkpoint) =>
      checkpoint.runId !== null &&
      checkpoint.appRunOrdinal !== null &&
      checkpoint.status !== "stale"
        ? [checkpoint.runId]
        : [],
    ),
  );
  const attemptsById = new Map(projection.attempts.map((attempt) => [attempt.id, attempt]));
  const providerTurnsById = new Map<
    OrchestrationV2ProviderTurn["id"],
    OrchestrationV2ProviderTurn
  >();
  const latestTurnByAttempt = new Map<RunAttemptId, OrchestrationV2ProviderTurn>();
  for (const turn of projection.providerTurns) {
    providerTurnsById.set(turn.id, turn);
    if (turn.runAttemptId === null) continue;
    const latest = latestTurnByAttempt.get(turn.runAttemptId);
    if (latest === undefined || turn.ordinal > latest.ordinal) {
      latestTurnByAttempt.set(turn.runAttemptId, turn);
    }
  }
  for (const run of projection.runs) {
    if (run.activeAttemptId === null || !captured.has(run.id)) continue;
    const attempt = attemptsById.get(run.activeAttemptId);
    const providerTurn =
      latestTurnByAttempt.get(run.activeAttemptId) ??
      (attempt?.providerTurnId == null ? undefined : providerTurnsById.get(attempt.providerTurnId));
    // A ready file checkpoint alone cannot restore the provider conversation.
    if (providerTurn?.providerThreadId === providerThread.id) available.set(run.id, run.ordinal);
  }
  return available;
}
