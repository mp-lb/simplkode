import * as Effect from "effect/Effect";
import type { ProviderThread } from "@mp-lb/simplcode-contracts";
import { acpProviderItemNativeId } from "../threads.ts";
import type { AcpSessionInput } from "../adapterContext.ts";

/** The session's scope and the ids it derives for provider items, messages, nodes and turns. */
export const makeAcpSessionIds = Effect.fnUntraced(function* (ctx: AcpSessionInput) {
  const { driver, idAllocator, input, options } = ctx;
  const sessionScope = yield* Effect.scope;
  const itemIdentityVersionCell: { value: 2 | undefined } = { value: input.initialProviderItemIdentityVersion ??
    (input.initialNativeThreadId === undefined ? 2 : undefined) };
  const providerNativeId = (nativeId: string) =>
    acpProviderItemNativeId({
      instanceId: options.instanceId,
      itemIdentityVersion: itemIdentityVersionCell.value,
      nativeId,
    });
  const providerNodeId = (nativeItemId: string) =>
    idAllocator.derive.nodeFromProviderItem({
      driver,
      nativeItemId: providerNativeId(nativeItemId),
    });
  const providerMessageId = (nativeItemId: string) =>
    idAllocator.derive.messageFromProviderItem({
      driver,
      nativeItemId: providerNativeId(nativeItemId),
    });
  const providerTurnItemId = (nativeItemId: string) =>
    idAllocator.derive.turnItemFromProviderItem({
      driver,
      nativeItemId: providerNativeId(nativeItemId),
    });
  const deriveProviderTurnId = (nativeTurnId: string) =>
    idAllocator.derive.providerTurn({
      driver,
      nativeTurnId: providerNativeId(nativeTurnId),
    });
  const useProviderThreadIdentity = (thread: ProviderThread): void => {
    itemIdentityVersionCell.value = thread.nativeMetadata?.itemIdentityVersion;
  };
  const sessionScopedId = (sessionId: string, nativeId: string): string =>
    JSON.stringify([sessionId, nativeId]);
  return {
    sessionScope,
    itemIdentityVersionCell,
    providerNativeId,
    providerNodeId,
    providerMessageId,
    providerTurnItemId,
    deriveProviderTurnId,
    useProviderThreadIdentity,
    sessionScopedId,
  };
});

export type AcpSessionIds = Effect.Success<ReturnType<typeof makeAcpSessionIds>>;
