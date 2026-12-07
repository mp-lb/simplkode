import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type {
  ProviderDriverKind,
  ProviderInstanceId,
  ProviderThread,
  ThreadId,
} from "@mp-lb/simplkode-contracts";

function acpScopedNativeId(instanceId: ProviderInstanceId, nativeId: string): string {
  return `provider-instance:${encodeURIComponent(instanceId)}:${nativeId}`;
}

export function acpProviderItemNativeId(input: {
  readonly instanceId: ProviderInstanceId;
  readonly itemIdentityVersion: 2 | undefined;
  readonly nativeId: string;
}): string {
  return input.itemIdentityVersion === 2
    ? acpScopedNativeId(input.instanceId, input.nativeId)
    : input.nativeId;
}

// Processes the agent starts inherit the thread id, so a tool run from its shell can find its
// thread. Claude and Codex sessions set the same variable (PortScanner.AGENT_THREAD_ENV; a
// string literal here because this package cannot reach apps/server).
export function acpThreadEnvironment(threadId: ThreadId | null): NodeJS.ProcessEnv | undefined {
  return threadId === null ? undefined : { SIMPLKODE_THREAD_ID: threadId };
}

export function nativeThreadId(
  driver: ProviderDriverKind,
  thread: ProviderThread,
): Effect.Effect<string, ProviderAdapter.ProviderAdapterProtocolError> {
  const id = thread.nativeThreadRef?.nativeId;
  if (id === null || id === undefined || id.trim().length === 0) {
    return Effect.fail(
      new ProviderAdapter.ProviderAdapterProtocolError({
        driver,
        detail: `Provider thread ${thread.id} is missing its ACP session id`,
      }),
    );
  }
  return Effect.succeed(id);
}

export function makeProviderThread(input: {
  readonly driver: ProviderDriverKind;
  readonly providerInstanceId: ProviderInstanceId;
  readonly idAllocator: IdAllocator.IdAllocator["Service"];
  readonly appThreadId: ProviderThread["appThreadId"];
  readonly providerSessionId: ProviderThread["providerSessionId"];
  readonly nativeThreadId: string;
  readonly ownerNodeId?: ProviderThread["ownerNodeId"];
  readonly itemIdentityVersion?: 2;
  readonly now: DateTime.Utc;
}): ProviderThread {
  return {
    id: input.idAllocator.derive.providerThread({
      driver: input.driver,
      providerInstanceId: input.providerInstanceId,
      nativeThreadId: input.nativeThreadId,
    }),
    driver: input.driver,
    providerInstanceId: input.providerInstanceId,
    providerSessionId: input.providerSessionId,
    appThreadId: input.appThreadId,
    ownerNodeId: input.ownerNodeId ?? null,
    nativeThreadRef: {
      driver: input.driver,
      nativeId: input.nativeThreadId,
      strength: "strong",
    },
    nativeConversationHeadRef: null,
    status: "idle",
    firstRunOrdinal: null,
    lastRunOrdinal: null,
    handoffIds: [],
    contextUsage: null,
    nativeMetadata:
      input.itemIdentityVersion === undefined
        ? null
        : { itemIdentityVersion: input.itemIdentityVersion },
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export interface PendingTerminalEnvironment {
  readonly environment: NodeJS.ProcessEnv | undefined;
  readonly claimUnknownSession: boolean;
  readonly sessionId: string | null;
}
