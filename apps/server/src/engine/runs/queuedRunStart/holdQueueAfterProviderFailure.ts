import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import {
  resolveProviderInstanceEnabled,
  type RunId,
  type ThreadId,
} from "@mp-lb/simplkode-contracts";
import {
  latestExecutedRun,
  latestRootProviderFailure,
} from "@mp-lb/simplkode-shared/engineThreadError";
import { isBufferedProviderNotification } from "../../subagents/NotificationMailbox.ts";
import { queuedRunsInDeliveryOrder } from "../QueuedRunOrder.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { QueuedRunCandidate } from "./queuedRunStartTypes.ts";

/**
 * Holding the queue when the queued run's provider instance is disabled or the run that just
 * ended failed on it. Otherwise it settles which run just ended, for the start's delivery.
 */
export const makeHoldQueueAfterProviderFailure = (ctx: OrchestratorContext) => {
  const { serverSettings, writeSystemEvents } = ctx;
  const holdQueueAfterProviderFailure = Effect.fnUntraced(function* (
    threadId: ThreadId,
    { projection, queuedRun }: QueuedRunCandidate,
    options:
      | {
          readonly failedRunId?: RunId;
          readonly endedRunId?: RunId;
          readonly latestRunEnded?: boolean;
        }
      | undefined,
  ) {
    const failedRun = latestExecutedRun(projection.runs);
    const endedRunId = options?.latestRunEnded === true ? failedRun?.id : options?.endedRunId;
    const failedRunId =
      options?.latestRunEnded === true && failedRun?.status === "failed"
        ? failedRun.id
        : options?.failedRunId;
    const failureClass =
      failedRun && failedRunId !== undefined && failedRun.id === failedRunId
        ? latestRootProviderFailure(failedRun, projection.turnItems)?.class
        : undefined;
    const settings = yield* serverSettings.getSettings.pipe(Effect.orDie);
    const machineInstance = Object.hasOwn(
      settings.providerInstances,
      queuedRun.providerInstanceId,
    )
      ? settings.providerInstances[queuedRun.providerInstanceId]
      : undefined;
    const instanceDisabled =
      machineInstance !== undefined && !resolveProviderInstanceEnabled(machineInstance);
    const providerFailed =
      failureClass !== undefined &&
      failureClass !== "validation_error" &&
      failedRun?.providerInstanceId === queuedRun.providerInstanceId;
    if (instanceDisabled || providerFailed) {
      // A buffered wake prompts nothing: it replays output the CLI already produced.
      const wakes =
        instanceDisabled
          ? []
          : queuedRunsInDeliveryOrder(projection).filter((run) => {
              const message = projection.messages.find(
                (candidate) => candidate.id === run.userMessageId,
              );
              return (
                run.queueHeld !== true &&
                message !== undefined &&
                isBufferedProviderNotification(message)
              );
            });
      const now = yield* DateTime.now;
      yield* writeSystemEvents(
        projection.runs
          .filter((run) => run.status === "queued" && !wakes.some((wake) => wake.id === run.id))
          .map((run) => ({
            type: "run.updated" as const,
            threadId,
            runId: run.id,
            providerInstanceId: run.providerInstanceId,
            occurredAt: now,
            payload: { ...run, queueHeld: true },
          })),
      );
      return { type: "done", value: wakes.length > 0 } as const;
    }
    return { type: "continue", endedRunId } as const;
  });
  return { holdQueueAfterProviderFailure };
};
