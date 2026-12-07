// Modified from T3 Code: simplkode ships no Cursor or Codex provider, so their runners are gone.
import * as Layer from "effect/Layer";

import * as ClaudeAdapter from "@mp-lb/simplkode-provider-claude/server";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ProviderContinuationRequests from "@mp-lb/simplkode-provider-core/server/ProviderContinuationRequests";

export type ProviderOrchestrationAdapterInfrastructure =
  | ClaudeAdapter.ClaudeAgentSdkQueryRunner
  | IdAllocator.IdAllocator;

/** Reuse the continuation worker's exact layer reference so memoization shares one queue. */
export const layer = Layer.mergeAll(
  ClaudeAdapter.layerQueryRunner,
  IdAllocator.layer,
  ProviderContinuationRequests.layer,
);
