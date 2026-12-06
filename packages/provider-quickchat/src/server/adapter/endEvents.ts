import type * as DateTime from "effect/DateTime";
import type { ProviderAdapterEvent } from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ReplyOutcome } from "./ReplyOutcome.ts";
import { replyOrdinal } from "./replyEvents.ts";
import type { ReplyTurn } from "./ReplyTurn.ts";
import { turnEvent } from "./turnEvent.ts";

/**
 * Ends the turn: the provider turn's last state, the provider thread (still
 * reusable: the next turn sends the history again) and the terminal event
 * the engine finishes the run on.
 */
export const endEvents = (
  turn: ReplyTurn,
  outcome: ReplyOutcome,
  now: DateTime.Utc,
): ReadonlyArray<ProviderAdapterEvent> => {
  const { driver, input } = turn;

  const base = {
    type: "turn.terminal" as const,
    driver,
    providerThreadId: input.providerThread.id,
    providerTurnId: turn.providerTurnId,
    runOrdinal: input.runOrdinal,
    threadDisposition: "reusable" as const,
  };

  return [
    turnEvent(turn, outcome.status, now),
    {
      type: "provider_thread.updated",
      driver,
      providerThread: {
        ...input.providerThread,
        providerSessionId: turn.providerSessionId,
        status: "idle",
        firstRunOrdinal:
          input.providerThread.firstRunOrdinal ?? input.runOrdinal,
        lastRunOrdinal: input.runOrdinal,
        updatedAt: now,
      },
    },
    outcome.status === "failed"
      ? {
          ...base,
          status: "failed",
          failureItemOrdinal: replyOrdinal(turn) + 1,
          failure: outcome.failure,
        }
      : { ...base, status: outcome.status, failure: null },
  ];
};
