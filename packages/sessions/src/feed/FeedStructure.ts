import * as Schema from "effect/Schema";
import { FeedState } from "./FeedState.ts";

/**
 * The parts of a feed that change together and are sent whole: the thread
 * and its runs, attempts, nodes, plans and provider records, and whether
 * older history is left out.
 */
export const FeedStructure = Schema.Struct({
  thread: FeedState.fields.thread,
  runs: FeedState.fields.runs,
  attempts: FeedState.fields.attempts,
  nodes: FeedState.fields.nodes,
  plans: FeedState.fields.plans,
  providerSessions: FeedState.fields.providerSessions,
  providerThreads: FeedState.fields.providerThreads,
  providerTurns: FeedState.fields.providerTurns,
  hasMoreHistory: FeedState.fields.hasMoreHistory,
});
