import * as KeyedLock from "@mp-lb/simplkode-shared/KeyedLock";
import * as Effect from "effect/Effect";
import {
  isWorkActive,
  type AppThread,
  type Run,
  type Subagent,
  type ProviderInstanceId,
  type ThreadId,
} from "@mp-lb/simplkode-contracts";
import type { PreparedMcpCredential } from "./liveSessions.ts";
import type { SessionManagerContext } from "./sessionManagerContext.ts";

/** Matches planDelegatedCompletionDelivery: true while a delegated task's result still wakes the thread. */
export const delegatedTaskWillWake = (records: {
  readonly thread: Pick<AppThread, "archivedAt" | "deletedAt">;
  readonly runs: ReadonlyArray<Pick<Run, "id" | "delegatedCompletion">>;
  readonly subagents: ReadonlyArray<
    Pick<Subagent, "origin" | "status" | "runId" | "completionDelivery">
  >;
}): boolean =>
  records.thread.archivedAt === null &&
  records.thread.deletedAt === null &&
  records.subagents.some((task) => {
    const run = records.runs.find((candidate) => candidate.id === task.runId);
    const delivery = task.completionDelivery?.state;
    return (
      task.origin === "app_owned" &&
      isWorkActive(task.status) &&
      run !== undefined &&
      (run.delegatedCompletion?.disposition ?? "open") === "open" &&
      delivery !== "acknowledged" &&
      delivery !== "delivered" &&
      delivery !== "disposed"
    );
  });

/** Each thread's credential for the tool server: issuing, reserving and revoking it. */
export const makeSessionMcpCredentials = Effect.fnUntraced(function* (ctx: SessionManagerContext) {
  const { mcpSessionRegistry, mcpSessions, options, projectionStore } = ctx;
  /** OpenCode consumes credentials during openSession; reserve them against revocation until publication. */
  const mcpCredentialReservations = new Map<string, number>();
  const mcpReservationKey = (threadId: ThreadId, mcpCredentialId: string) =>
    `${threadId}\0${mcpCredentialId}`;
  const reserveMcpCredential = (threadId: ThreadId, mcpCredentialId: string) => {
    const key = mcpReservationKey(threadId, mcpCredentialId);
    mcpCredentialReservations.set(key, (mcpCredentialReservations.get(key) ?? 0) + 1);
  };
  const dropMcpCredentialReservation = (threadId: ThreadId, mcpCredentialId: string) => {
    const key = mcpReservationKey(threadId, mcpCredentialId);
    const count = mcpCredentialReservations.get(key) ?? 0;
    if (count <= 1) {
      mcpCredentialReservations.delete(key);
    } else {
      mcpCredentialReservations.set(key, count - 1);
    }
  };
  const isMcpCredentialReserved = (threadId: ThreadId, mcpCredentialId: string) =>
    (mcpCredentialReservations.get(mcpReservationKey(threadId, mcpCredentialId)) ?? 0) > 0;
  const mcpPrepareLock = yield* KeyedLock.make<ThreadId>();
  /**
   * Serialize prepares per thread so concurrent rotations cannot revoke each other's credentials.
   */
  const prepareMcpSession = (
    threadId: ThreadId,
    providerInstanceId: ProviderInstanceId,
  ): Effect.Effect<PreparedMcpCredential> =>
    options.configureMcp === false
      ? mcpSessions
          .clear(threadId)
          .pipe(Effect.as<PreparedMcpCredential>({ mcpCredentialId: undefined, issued: false }))
      : mcpPrepareLock.withLock(
          threadId,
          Effect.gen(function* () {
            const supportsBackgroundWait = yield* ctx.registry.get(providerInstanceId).pipe(
              Effect.flatMap((adapter) => adapter.getCapabilities()),
              Effect.map((capabilities) => capabilities.tools.supportsBackgroundWait === true),
              Effect.orElseSucceed(() => false),
            );
            const subagent = yield* projectionStore.getThread(threadId).pipe(
              Effect.map((thread) => thread.lineage.relationshipToParent === "subagent"),
              Effect.orElseSucceed(() => false),
            );
            const existing = yield* mcpSessions.read(threadId);
            if (existing !== undefined) {
              // Reserve before async validation so release cannot revoke between validation and reservation.
              reserveMcpCredential(threadId, existing.providerSessionId);
              const rawToken = existing.authorizationHeader.replace(/^Bearer\s+/, "");
              // Interrupted resolution must release the reservation before the caller learns of it.
              const resolved = yield* mcpSessionRegistry
                .resolve(rawToken)
                .pipe(
                  Effect.onInterrupt(() =>
                    Effect.sync(() =>
                      dropMcpCredentialReservation(threadId, existing.providerSessionId),
                    ),
                  ),
                );
              if (
                resolved !== undefined &&
                resolved.thread.threadId === threadId &&
                resolved.thread.providerInstanceId === providerInstanceId &&
                resolved.capabilities.has("background_wait") === supportsBackgroundWait &&
                // A credential issued while the lineage read failed is replaced once it works.
                (resolved.thread.subagent === true) === subagent
              ) {
                return { mcpCredentialId: existing.providerSessionId, issued: false };
              }
              dropMcpCredentialReservation(threadId, existing.providerSessionId);
            }
            yield* mcpSessionRegistry.revokeThread(threadId);
            const credential = yield* mcpSessionRegistry.issue({
              supportsBackgroundWait,
              threadId,
              providerInstanceId,
              subagent,
            });
            yield* mcpSessions.set({
              ...credential.config,
              hasPendingWake: projectionStore
                .getThreadRecords(threadId, ["runs", "subagents"])
                .pipe(
                  Effect.map(delegatedTaskWillWake),
                  Effect.orElseSucceed(() => false),
                ),
            });
            reserveMcpCredential(threadId, credential.config.providerSessionId);
            return { mcpCredentialId: credential.config.providerSessionId, issued: true };
          }),
        );
  const clearMcpSession = (threadId: ThreadId, mcpCredentialId?: string) =>
    mcpCredentialId === undefined
      ? mcpSessionRegistry
          .revokeThread(threadId)
          .pipe(Effect.tap(() => mcpSessions.clear(threadId)))
      : mcpSessionRegistry.revokeProviderSession(mcpCredentialId).pipe(
          Effect.tap(() =>
            Effect.gen(function* () {
              if ((yield* mcpSessions.read(threadId))?.providerSessionId === mcpCredentialId) {
                yield* mcpSessions.clear(threadId);
              }
            }),
          ),
        );
  return {
    mcpCredentialReservations,
    mcpReservationKey,
    reserveMcpCredential,
    dropMcpCredentialReservation,
    isMcpCredentialReserved,
    mcpPrepareLock,
    prepareMcpSession,
    clearMcpSession,
  };
});

export type SessionMcpCredentials = Effect.Success<ReturnType<typeof makeSessionMcpCredentials>>;
