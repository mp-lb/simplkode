// Modified from T3 Code: simplkode ships no Cursor provider, so its SDK runners are gone.
import * as Layer from "effect/Layer";

import * as ClaudeAdapter from "@mp-lb/simplkode-provider-claude/server";
import * as CodexAdapter from "@mp-lb/simplkode-provider-codex/server";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ProviderContinuationRequests from "@mp-lb/simplkode-provider-core/server/ProviderContinuationRequests";

export type ProviderOrchestrationAdapterInfrastructure =
  | ClaudeAdapter.ClaudeAgentSdkQueryRunner
  | CodexAdapter.CodexAppServerClientFactory
  | IdAllocator.IdAllocator;

/** Reuse the continuation worker's exact layer reference so memoization shares one queue. */
export const layer = Layer.mergeAll(
  ClaudeAdapter.layerQueryRunner,
  CodexAdapter.layerAppServerClientFactory,
  IdAllocator.layer,
  ProviderContinuationRequests.layer,
);
