import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as ProviderHost from "@mp-lb/simplcode-provider-core/server/ProviderHost";
import * as McpProviderSessions from "@mp-lb/simplcode-provider-core/server/McpProviderSessions";
import * as OpenCodeRuntime from "../OpenCodeRuntime.ts";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as ProviderContinuationRequests from "@mp-lb/simplcode-provider-core/server/ProviderContinuationRequests";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { OpenCodeAdapterOptions } from "./options.ts";

/**
 * What every session of one OpenCode adapter shares: its options, services and message id
 * clock.
 */
export const makeOpenCodeAdapterContext = Effect.fnUntraced(function* (options: OpenCodeAdapterOptions) {
  const runtime = yield* OpenCodeRuntime.OpenCodeRuntime;
  const idAllocator = yield* IdAllocator.IdAllocator;
  const host = yield* ProviderHost.ProviderHost;
  const mcpSessions = yield* McpProviderSessions.McpProviderSessions;
  const continuationRequests = yield* ProviderContinuationRequests.ProviderContinuationRequests;
  const messageIdClock = yield* Ref.make({ epochMillis: -1, counter: 0 });
  return { options, runtime, idAllocator, host, mcpSessions, continuationRequests, messageIdClock };
});

export type OpenCodeAdapterContext = Effect.Success<ReturnType<typeof makeOpenCodeAdapterContext>>;

/** What a session's factories start from: the adapter's context and openSession's input. */
export type OpenCodeSessionInput = OpenCodeAdapterContext & {
  readonly input: ProviderAdapter.ProviderAdapterOpenSessionInput;
};
