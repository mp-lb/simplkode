import type { ProviderTurn } from "@mp-lb/simplcode-contracts";
import type * as DateTime from "effect/DateTime";
import type { ProviderAdapterEvent } from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ReplyTurn } from "./ReplyTurn.ts";

/** The provider turn as it now stands. */
export const turnEvent = (
  turn: ReplyTurn,
  status: ProviderTurn["status"],
  completedAt: DateTime.Utc | null,
): ProviderAdapterEvent => ({
  type: "provider_turn.updated",
  driver: turn.driver,
  threadId: turn.input.threadId,
  providerTurn: {
    id: turn.providerTurnId,
    providerThreadId: turn.input.providerThread.id,
    nodeId: turn.input.rootNodeId,
    runAttemptId: turn.input.attemptId,
    nativeTurnRef: null,
    ordinal: turn.input.providerTurnOrdinal,
    status,
    startedAt: turn.startedAt,
    completedAt,
    model: turn.input.modelSelection.model,
  },
});
