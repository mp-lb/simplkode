import type {
  ProviderDriverKind,
  ProviderInstanceId,
  ProviderSessionId,
  ProviderThread,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import type * as DateTime from "effect/DateTime";
import { derive } from "@mp-lb/simplkode-provider-core/server/IdAllocator";

/**
 * The provider thread a quick chat runs in. A model API has no threads of
 * its own, so the native id is the app thread's: the same in every session,
 * which keeps the engine from treating a new session as one that lost the
 * conversation. The stored row, when there is one, keeps its id.
 */
export const providerThreadFor = (input: {
  readonly driver: ProviderDriverKind;
  readonly instanceId: ProviderInstanceId;
  readonly providerSessionId: ProviderSessionId;
  readonly threadId: ThreadId;
  readonly existing: ProviderThread | undefined;
  readonly now: DateTime.Utc;
}): ProviderThread => {
  const nativeId = `quickchat:${input.threadId}`;
  return {
    ...(input.existing ?? {
      id: derive.providerThread({
        driver: input.driver,
        providerInstanceId: input.instanceId,
        nativeThreadId: nativeId,
      }),
      driver: input.driver,
      providerInstanceId: input.instanceId,
      appThreadId: input.threadId,
      ownerNodeId: null,
      firstRunOrdinal: null,
      lastRunOrdinal: null,
      handoffIds: [],
      createdAt: input.now,
    }),
    providerSessionId: input.providerSessionId,
    nativeThreadRef: { driver: input.driver, nativeId, strength: "weak" },
    nativeConversationHeadRef: null,
    status: "idle",
    updatedAt: input.now,
  };
};
