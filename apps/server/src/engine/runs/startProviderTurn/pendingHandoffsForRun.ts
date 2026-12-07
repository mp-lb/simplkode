import type { ContextHandoff, Run } from "@mp-lb/simplkode-contracts";
import { isSlashCommandMessage } from "../../providerSessions/ContextHandoffDelivery.ts";
import type { TurnStartProjection } from "./turnStartState.ts";

/** The ready context handoffs a starting run delivers. */
export const pendingHandoffsForRun = (projection: TurnStartProjection, run: Run) => {
  const isPendingForRun = (handoff: ContextHandoff, anyProviderThread = false) =>
    handoff.status === "ready" &&
    (handoff.targetRunId === run.id ||
      ((anyProviderThread || handoff.toProviderThreadId === run.providerThreadId) &&
        projection.runs.some(
          (source) =>
            source.id === handoff.targetRunId &&
            // A settled delivery retires history of this thread: the session that took it
            // holds it, and a fresh session starts from a full summary of the thread.
            (((source.status === "failed" ||
              source.status === "interrupted" ||
              source.status === "cancelled") &&
              !(
                (handoff.delivery?.status === "injected" ||
                  handoff.delivery?.status === "inline") &&
                handoff.fromProviderThreadIds.length > 0 &&
                handoff.fromProviderThreadIds.every((id) =>
                  projection.providerThreads.some((candidate) => candidate.id === id),
                )
              )) ||
              (source.status === "completed" &&
                handoff.delivery === undefined &&
                // Slash command turns defer history to the next turn.
                projection.messages.some(
                  (message) =>
                    message.id === source.userMessageId && isSlashCommandMessage(message),
                ))),
        )));
  return projection.contextHandoffs.filter((handoff) => isPendingForRun(handoff));
};
