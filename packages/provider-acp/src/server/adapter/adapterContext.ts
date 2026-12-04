import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as ProviderHost from "@mp-lb/simplcode-provider-core/server/ProviderHost";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as McpProviderSessions from "@mp-lb/simplcode-provider-core/server/McpProviderSessions";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { AgentScope } from "@mp-lb/simplcode-shared/AgentScope";
import type { AcpAdapterOptions } from "./options.ts";

/** What every session of one ACP adapter shares: its options, flavor, services and capabilities. */
export const makeAcpAdapterContext = Effect.fnUntraced(function* (options: AcpAdapterOptions) {
  const random = yield* SecureRandom.SecureRandom;
  const fileSystem = yield* FileSystem.FileSystem;
  const childProcessSpawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const agentScope = yield* AgentScope;
  const idAllocator = yield* IdAllocator.IdAllocator;
  const host = yield* ProviderHost.ProviderHost;
  const mcpSessions = yield* McpProviderSessions.McpProviderSessions;
  const { flavor } = options;
  const driver = flavor.driver;
  const continuationRequests = options.continuationRequests;

  const readCapabilities = Effect.gen(function* () {
    if (flavor.supportsNativeGoals === undefined) return flavor.capabilities;
    return {
      ...flavor.capabilities,
      turns: {
        ...flavor.capabilities.turns,
        supportsNativeGoals: yield* flavor.supportsNativeGoals,
      },
    };
  });
  return {
    options,
    random,
    fileSystem,
    childProcessSpawner,
    agentScope,
    idAllocator,
    host,
    mcpSessions,
    flavor,
    driver,
    continuationRequests,
    readCapabilities,
  };
});

export type AcpAdapterContext = Effect.Success<ReturnType<typeof makeAcpAdapterContext>>;

/** What a session's factories start from: the adapter's context and openSession's input. */
export type AcpSessionInput = AcpAdapterContext & { readonly input: ProviderAdapter.ProviderAdapterOpenSessionInput };
