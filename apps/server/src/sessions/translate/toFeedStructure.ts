import type { FeedState } from "@mp-lb/simplcode-sessions";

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
}: FeedState) => ({
  thread,
  runs,
  attempts,
  nodes,
  plans,
  providerSessions,
  providerThreads,
  providerTurns,
});
