import {
  AppThread,
  Checkpoint,
  ExecutionNode,
  PlanArtifact,
  ProjectedTurnItem,
  ProviderSession,
  ProviderThread,
  ProviderTurn,
  Run,
  RunAttempt,
} from "@mp-lb/simplkode-contracts";
import * as Schema from "effect/Schema";

/**
 * What the T3-like feed is built from: the parts of the engine's thread that
 * T3 Code's client turns into its timeline (`session-logic.ts`) and its run
 * summaries (`threadExecution.ts`). Unlike the rest of this interface it uses
 * the engine's own types, so T3's feed code ports as is. Only the feed may use
 * it; see docs/internals/t3-port.md.
 */
export const FeedState = Schema.Struct({
  thread: AppThread,
  visibleTurnItems: Schema.Array(ProjectedTurnItem),
  runs: Schema.Array(Run),
  attempts: Schema.Array(RunAttempt),
  nodes: Schema.Array(ExecutionNode),
  plans: Schema.Array(PlanArtifact),
  providerSessions: Schema.Array(ProviderSession),
  providerThreads: Schema.Array(ProviderThread),
  providerTurns: Schema.Array(ProviderTurn),
  /** Where the conversation can rewind to: one per finished run. */
  checkpoints: Schema.Array(Checkpoint),
  /** Older history is left out; `watchFeed` with more `earlierPages` reads it. */
  hasMoreHistory: Schema.Boolean,
  /** Fetchable URLs for the turn items' attachments, by attachment id. */
  attachmentUrls: Schema.Record(Schema.String, Schema.String),
});
export type FeedState = typeof FeedState.Type;
