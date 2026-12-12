import type { FeedState } from "@mp-lb/simplkode-sessions";

/** The parts of a feed sent whole in a `structure` event. */
export const toFeedStructure = ({
  thread,
  runs,
  attempts,
  nodes,
  plans,
  providerSessions,
  providerThreads,
  providerTurns,
  checkpoints,
  hasMoreHistory,
}: FeedState) => ({
  thread,
  runs,
  attempts,
  nodes,
  plans,
  providerSessions,
  providerThreads,
  providerTurns,
  checkpoints,
  hasMoreHistory,
});
