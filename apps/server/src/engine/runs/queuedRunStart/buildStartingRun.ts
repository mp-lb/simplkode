import type { Run } from "@mp-lb/simplcode-contracts";
import { wakeWorkStartedAt } from "../runHelpers.ts";
import type { QueuedExecution } from "./prepareQueuedExecution.ts";
import type {
  QueuedHandoffPlan,
  QueuedProviderPlan,
  QueuedRunStartTarget,
} from "./queuedRunStartTypes.ts";

/** The queued run as it starts: on its provider thread, at its ordinal, out of the queue. */
export function buildStartingRun(
  { projection, queuedRun, queuedMessage, ordinal }: QueuedRunStartTarget,
  { queuedProviderThread }: QueuedProviderPlan,
  { handoff }: QueuedHandoffPlan,
  { queueDelivery }: QueuedExecution,
): Run {
  const activeHandoff = handoff;
  const startingRun: Run = {
    ...queuedRun,
    providerThreadId: queuedProviderThread.id,
    ordinal,
    status: "starting",
    queuePosition: null,
    startedAt: null,
    contextHandoffId: activeHandoff?.id ?? null,
    ...wakeWorkStartedAt(
      projection,
      {
        createdBy: queuedMessage.createdBy,
        creationSource: queuedMessage.creationSource,
        senderThreadId: queuedMessage.senderThreadId,
        notification: queuedMessage.notification,
        delegatedCompletion: queuedMessage.delegatedCompletion,
        restartContinuationOfRunId: queuedRun.restartContinuationOfRunId,
      },
      queueDelivery,
    ),
  };
  return startingRun;
}
