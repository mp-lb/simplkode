import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ProviderInstanceId, ProviderSessionId, ThreadId } from "@mp-lb/simplcode-contracts";
import { type PreparedMcpCredential, sessionKey } from "./liveSessions.ts";
import type { SessionManagerContext } from "./sessionManagerContext.ts";
import type { SessionMcpCredentials } from "./sessionMcpCredentials.ts";
import type { SessionReleaseRecords } from "./sessionReleaseRecords.ts";

/** Which threads a provider session serves, and which provider threads it has loaded. */
export const makeSessionThreadAttachments = (
  ctx: SessionManagerContext &
    SessionMcpCredentials &
    SessionReleaseRecords,
) => {
  const {
    clearMcpSession,
    dropMcpCredentialReservation,
    isMcpCredentialReserved,
    prepareMcpSession,
    sessions,
    threadAttachment,
    threadAttachmentKey,
    withActivityError,
    writeProviderSessionEvents,
  } = ctx;
  const attachThread = (input: {
    readonly providerSessionId: ProviderSessionId;
    readonly threadId: ThreadId;
  }) =>
    withActivityError(
      input.providerSessionId,
      Ref.modify(sessions, (current) => {
        const entry = current.get(sessionKey(input.providerSessionId));
        if (entry === undefined || entry.attachedThreadIds.has(input.threadId)) {
          return [undefined, current] as const;
        }
        const updated = new Map(current);
        updated.set(sessionKey(input.providerSessionId), {
          ...entry,
          attachedThreadIds: new Set([...entry.attachedThreadIds, input.threadId]),
        });
        return [entry.runtime, updated] as const;
      }),
    );

  const removeThreadAttachment = (input: {
    readonly providerSessionId: ProviderSessionId;
    readonly threadId: ThreadId;
    readonly runtime: ProviderAdapter.ProviderAdapterV2SessionRuntime;
  }) =>
    Ref.update(sessions, (current) => {
      const key = sessionKey(input.providerSessionId);
      const entry = current.get(key);
      if (
        entry === undefined ||
        entry.runtime !== input.runtime ||
        !entry.attachedThreadIds.has(input.threadId)
      ) {
        return current;
      }
      const attachedThreadIds = new Set(entry.attachedThreadIds);
      attachedThreadIds.delete(input.threadId);
      const loadedProviderThreadKeyByThread = new Map(entry.loadedProviderThreadKeyByThread);
      loadedProviderThreadKeyByThread.delete(input.threadId);
      const updated = new Map(current);
      updated.set(key, {
        ...entry,
        attachedThreadIds,
        loadedProviderThreadKeyByThread,
      });
      return updated;
    });

  const isProviderThreadLoaded = (input: {
    readonly providerSessionId: ProviderSessionId;
    readonly threadId: ThreadId;
    readonly providerThreadKey: string;
  }) =>
    Ref.get(sessions).pipe(
      Effect.map(
        (current) =>
          current
            .get(sessionKey(input.providerSessionId))
            ?.loadedProviderThreadKeyByThread.get(input.threadId) === input.providerThreadKey,
      ),
    );

  const forgetProviderThreadLoaded = (input: {
    readonly providerSessionId: ProviderSessionId;
    readonly threadId: ThreadId;
    readonly runtime: ProviderAdapter.ProviderAdapterV2SessionRuntime;
  }) =>
    Ref.update(sessions, (current) => {
      const key = sessionKey(input.providerSessionId);
      const entry = current.get(key);
      if (
        entry?.runtime !== input.runtime ||
        !entry.loadedProviderThreadKeyByThread.has(input.threadId)
      ) {
        return current;
      }
      const loadedProviderThreadKeyByThread = new Map(entry.loadedProviderThreadKeyByThread);
      loadedProviderThreadKeyByThread.delete(input.threadId);
      return new Map(current).set(key, { ...entry, loadedProviderThreadKeyByThread });
    });

  const markProviderThreadLoaded = (input: {
    readonly providerSessionId: ProviderSessionId;
    readonly threadId: ThreadId;
    readonly providerThreadKey: string;
  }) =>
    Ref.update(sessions, (current) => {
      const key = sessionKey(input.providerSessionId);
      const entry = current.get(key);
      if (entry === undefined) {
        return current;
      }
      const loadedProviderThreadKeyByThread = new Map(entry.loadedProviderThreadKeyByThread);
      loadedProviderThreadKeyByThread.set(input.threadId, input.providerThreadKey);
      const updated = new Map(current);
      updated.set(key, {
        ...entry,
        loadedProviderThreadKeyByThread,
      });
      return updated;
    });

  const ensureThreadAttached = (input: {
    readonly providerSessionId: ProviderSessionId;
    readonly threadId: ThreadId;
    readonly providerInstanceId: ProviderInstanceId;
  }) =>
    Effect.suspend(() => {
      let attachedTo: ProviderAdapter.ProviderAdapterV2SessionRuntime | undefined;
      let preparedForCleanup: PreparedMcpCredential | undefined;
      let reservationDropped = false;
      const dropReservation = () => {
        if (!reservationDropped && preparedForCleanup?.mcpCredentialId !== undefined) {
          reservationDropped = true;
          dropMcpCredentialReservation(input.threadId, preparedForCleanup.mcpCredentialId);
        }
      };
      // Lock attach through rollback so concurrent attaches cannot observe an attachment about to be undone.
      const attach = Effect.gen(function* () {
        const attached = yield* attachThread(input).pipe(
          // Record without interruption so cleanup undoes only this call's attachment.
          Effect.tap((runtime) => Effect.sync(() => (attachedTo = runtime))),
          Effect.uninterruptible,
        );
        if (attached !== undefined) {
          const prepared = yield* prepareMcpSession(input.threadId, input.providerInstanceId);
          preparedForCleanup = prepared;
          if (prepared.mcpCredentialId !== undefined) {
            const mcpCredentialId = prepared.mcpCredentialId;
            yield* Ref.update(sessions, (current) => {
              const key = sessionKey(input.providerSessionId);
              const entry = current.get(key);
              if (entry === undefined) return current;
              const mcpCredentialIdByThread = new Map(entry.mcpCredentialIdByThread);
              mcpCredentialIdByThread.set(input.threadId, mcpCredentialId);
              const updated = new Map(current);
              updated.set(key, { ...entry, mcpCredentialIdByThread });
              return updated;
            });
          }
          const entry = (yield* Ref.get(sessions)).get(sessionKey(input.providerSessionId));
          if (entry !== undefined) {
            yield* withActivityError(
              input.providerSessionId,
              writeProviderSessionEvents({
                runtime: entry.runtime,
                threadIds: [input.threadId],
                type: "provider-session.attached",
                payload: entry.runtime.providerSession,
              }),
            );
          }
        }
      }).pipe(
        Effect.onError(() =>
          attachedTo === undefined
            ? Effect.void
            : removeThreadAttachment({ ...input, runtime: attachedTo }).pipe(
                Effect.andThen(
                  Effect.suspend(() => {
                    dropReservation();
                    // Other live processes hold reused MCP credentials; revocation would break their clients.
                    if (preparedForCleanup?.issued !== true) return Effect.void;
                    const mcpCredentialId = preparedForCleanup.mcpCredentialId;
                    const attachedRuntime = attachedTo;
                    return Ref.get(sessions).pipe(
                      Effect.flatMap((current) =>
                        (mcpCredentialId !== undefined &&
                          isMcpCredentialReserved(input.threadId, mcpCredentialId)) ||
                        Array.from(current.values()).some(
                          (other) =>
                            other.runtime !== attachedRuntime &&
                            (other.attachedThreadIds.has(input.threadId) ||
                              (mcpCredentialId !== undefined &&
                                other.mcpCredentialIdByThread.get(input.threadId) ===
                                  mcpCredentialId)),
                        )
                          ? Effect.void
                          : clearMcpSession(input.threadId, mcpCredentialId),
                      ),
                    );
                  }),
                ),
              ),
        ),
      );
      return threadAttachment
        .withLock(threadAttachmentKey(input), attach)
        .pipe(Effect.ensuring(Effect.sync(dropReservation)));
    });
  return {
    attachThread,
    removeThreadAttachment,
    isProviderThreadLoaded,
    forgetProviderThreadLoaded,
    markProviderThreadLoaded,
    ensureThreadAttached,
  };
};

export type SessionThreadAttachments = ReturnType<typeof makeSessionThreadAttachments>;
