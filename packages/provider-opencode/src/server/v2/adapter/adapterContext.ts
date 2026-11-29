import * as Path from "effect/Path";
import * as Deferred from "effect/Deferred";
import * as Digest from "effect/crypto/Digest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import type * as Scope from "effect/Scope";
import * as ProviderHost from "@mp-lb/simplcode-provider-core/server/ProviderHost";
import * as OpenCode2Server from "../OpenCode2Server.ts";
import type * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import * as McpProviderSessions from "@mp-lb/simplcode-provider-core/server/McpProviderSessions";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as ProviderContinuationRequests from "@mp-lb/simplcode-provider-core/server/ProviderContinuationRequests";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ProviderInstanceId } from "@mp-lb/simplcode-contracts";
import { OPENCODE_PROVIDER } from "../../adapter.ts";
import { orchestrationMcpServerName } from "./permissions.ts";

/**
 * What every session of one OpenCode 2 adapter shares: its services, native goal support and
 * the server it borrows.
 */
export const makeOpenCode2AdapterContext = Effect.fnUntraced(function* (instanceId: ProviderInstanceId) {
  const server = yield* OpenCode2Server.OpenCode2Server;
  const idAllocator = yield* IdAllocator.IdAllocator;
  const host = yield* ProviderHost.ProviderHost;
  const mcpSessions = yield* McpProviderSessions.McpProviderSessions;
  const fileSystem = yield* FileSystem.FileSystem;
  const paths = yield* Path.Path;
  const continuationRequests = yield* ProviderContinuationRequests.ProviderContinuationRequests;
  const crypto = yield* Digest.Digest;
  const driver = OPENCODE_PROVIDER;
  const nativeGoalSupportCell: { value: boolean | undefined } = { value: undefined };
  const mcpServerNameFor = (threadId: string) =>
    orchestrationMcpServerName(threadId).pipe(Effect.provideService(Digest.Digest, crypto));

  const borrow = Effect.gen(function* () {
    const lent = yield* Deferred.make<
      OpenCode2Server.OpenCode2Connection,
      OpenCodeRuntime.OpenCodeRuntimeError
    >();
    yield* server
      .withConnection((connection) =>
        Deferred.succeed(lent, connection).pipe(Effect.andThen(Effect.never)),
      )
      .pipe(
        Effect.catch((error) => Deferred.fail(lent, error)),
        Effect.forkScoped,
      );
    return yield* Deferred.await(lent);
  });
  return {
    instanceId,
    server,
    idAllocator,
    host,
    mcpSessions,
    fileSystem,
    paths,
    continuationRequests,
    crypto,
    driver,
    nativeGoalSupportCell,
    mcpServerNameFor,
    borrow,
  };
});

export type OpenCode2AdapterContext = Effect.Success<ReturnType<typeof makeOpenCode2AdapterContext>>;

/** What a session's factories start from: the adapter's context and openSession's input. */
export type OpenCode2SessionInput = OpenCode2AdapterContext & {
  readonly input: Parameters<ProviderAdapter.ProviderAdapter["Service"]["openSession"]>[0];
  readonly initial: {
    readonly connection: OpenCode2Server.OpenCode2Connection;
    readonly scope: Scope.Closeable;
  };
};
