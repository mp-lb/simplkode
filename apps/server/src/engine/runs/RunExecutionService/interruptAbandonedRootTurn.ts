import type * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { ProviderThread, ProviderTurn, ProviderTurnId } from "@mp-lb/simplkode-contracts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import { isTerminalProviderTurnStatus } from "./isTerminalProviderTurnStatus.ts";

/**
 * Interrupts the root turn a failed ingestion abandoned, restarting the runtime, and returns
 * the turn snapshot to store with the failed run, or `null` when the interrupt failed.
 */
export const interruptAbandonedRootTurn = (
  input: RunExecutionServiceStartRootRunInput,
  abandoned: {
    readonly providerThread: ProviderThread;
    readonly rootProviderTurnId: ProviderTurnId;
    readonly rootProviderTurn: ProviderTurn | null;
    readonly completedAt: DateTime.Utc;
  },
): Effect.Effect<ProviderTurn | null> => {
  const { providerThread, rootProviderTurn, completedAt } = abandoned;
  return input.session
    .interruptTurn({
      providerThread,
      providerTurnId: abandoned.rootProviderTurnId,
      requestRuntimeRestart: true,
    })
    .pipe(
      Effect.as(true),
      // An adapter whose session scope is closing exits interrupted. That is
      // its fiber, not this one: Effect never hands a fiber its own interrupt.
      Effect.catchCause((interruptCause) =>
        Effect.logWarning(
          "engine failed to interrupt turn after ingestion failure",
          { runId: input.run.id, cause: interruptCause },
        ).pipe(Effect.as(false)),
      ),
      // A failed interrupt leaves the stored turn running so the next start
      // retries it. The snapshot is cached before it is published, so it may
      // not be stored: replay a terminal one as-is.
      Effect.map((interrupted) =>
        !interrupted || rootProviderTurn === null
          ? null
          : isTerminalProviderTurnStatus(rootProviderTurn.status)
            ? rootProviderTurn
            : {
                ...rootProviderTurn,
                status: "interrupted" as const,
                completedAt,
              },
      ),
    );
};
