import * as Effect from "effect/Effect";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ProviderThread } from "@mp-lb/simplkode-contracts";
import { ContextHandoffBackgroundWorkError } from "@mp-lb/simplkode-provider-core/server/failure";
import type { LoadFromProvider } from "./loadFromProvider.ts";
import type { TurnStart } from "./turnStartState.ts";

/**
 * Checks for background work still running on a native thread, and fails the load when a fresh
 * session would orphan it.
 */
export const makePendingWorkGuard = (turnStart: TurnStart, loadFromProvider: LoadFromProvider) => {
  const { input, projection, providerThread, session } = turnStart;
  const { runId } = input;
  // A fresh session would orphan background work still running on the native thread.
  const hasPendingWork = (thread: ProviderThread) =>
    session.hasPendingBackgroundWorkForThread?.(thread, { includeSubagents: true }) ??
    session.hasPendingBackgroundWork ??
    Effect.succeed(false);
  const failForPendingWork = loadFromProvider(
    turnStart,
    Effect.fail(
      new ProviderAdapter.ProviderAdapterTurnStartError({
        driver: session.driver,
        threadId: projection.thread.id,
        providerThreadId: providerThread.id,
        runId,
        cause: new ContextHandoffBackgroundWorkError(),
      }),
    ),
  );
  return { hasPendingWork, failForPendingWork };
};

export type PendingWorkGuard = ReturnType<typeof makePendingWorkGuard>;
