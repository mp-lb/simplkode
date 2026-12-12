import type { FeedEvent } from "./FeedEvent.ts";
import type { FeedState } from "./FeedState.ts";

/**
 * Folds a feed event into the state a client holds (null before the
 * snapshot). Items keep their order: new ones go where the engine put them,
 * by `position`.
 */
export const applyFeedEvent = (
  state: FeedState | null,
  event: FeedEvent,
): FeedState | null => {
  if (event.type === "snapshot") return event.state;
  if (state === null) return null;
  if (event.type === "attachmentUrls")
    return { ...state, attachmentUrls: event.attachmentUrls };

  if (event.type === "structure")
    return {
      ...state,
      thread: event.thread,
      runs: event.runs,
      attempts: event.attempts,
      nodes: event.nodes,
      plans: event.plans,
      providerSessions: event.providerSessions,
      providerThreads: event.providerThreads,
      providerTurns: event.providerTurns,
      checkpoints: event.checkpoints,
      hasMoreHistory: event.hasMoreHistory,
    };

  const removed = new Set(event.removed);
  const upserted = new Map(event.upserted.map((row) => [row.item.id, row]));

  const kept = state.visibleTurnItems
    .filter((row) => !removed.has(row.item.id))
    .map((row) => upserted.get(row.item.id) ?? row);

  const known = new Set(kept.map((row) => row.item.id));
  const added = event.upserted.filter((row) => !known.has(row.item.id));

  return {
    ...state,
    visibleTurnItems: [...kept, ...added].toSorted(
      (a, b) => a.position - b.position,
    ),
  };
};
