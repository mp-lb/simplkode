import type { FeedState } from "@mp-lb/simplcode-sessions";
import type { ThreadProjection } from "@mp-lb/simplcode-contracts";

/** The feed's input from the engine's thread projection; see `FeedState`. */
export const toFeedState = (
  projection: ThreadProjection,
  hasMoreHistory: boolean,
  attachmentUrls: Record<string, string>,
): FeedState => ({
  thread: projection.thread,
  visibleTurnItems: projection.visibleTurnItems,
  runs: projection.runs,
  attempts: projection.attempts,
  nodes: projection.nodes,
  plans: projection.plans,
  providerSessions: projection.providerSessions,
  providerThreads: projection.providerThreads,
  providerTurns: projection.providerTurns,
  hasMoreHistory,
  attachmentUrls,
});
