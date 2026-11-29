import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import type { RunId, ThreadId, ThreadProjection } from "@mp-lb/simplcode-contracts";
import { isActiveRun } from "../../commands/CommandPolicy.ts";
import {
  nextQueuedRun,
  queuedRunModelSelection,
  usageLimitHoldsQueue,
} from "../queueHelpers.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { QueuedRunCandidate } from "./queuedRunStartTypes.ts";

/**
 * Picking the queued run to start: only on an idle, active thread, after cancelling stale
 * question wakes, and not while a usage limit holds the queue.
 */
export const makeSelectQueuedRun = <CancelError>(
  ctx: OrchestratorContext,
  deps: {
    readonly cancelStaleQuestionWakes: (
      projection: ThreadProjection,
    ) => Effect.Effect<boolean, CancelError>;
  },
) => {
  const { projectionStore, readCommandProjection } = ctx;
  const { cancelStaleQuestionWakes } = deps;
  const selectQueuedRun = Effect.fnUntraced(function* (
    threadId: ThreadId,
    options:
      | {
          readonly queuedRunId?: RunId;
          readonly userStarted?: boolean;
        }
      | undefined,
  ) {
    if (!(yield* projectionStore.canStartQueuedRun(threadId))) return;
    let projection = yield* readCommandProjection(threadId);
    if (
      projection.thread.archivedAt !== null ||
      projection.thread.deletedAt !== null ||
      projection.runs.some(isActiveRun)
    ) {
      return;
    }

    if (yield* cancelStaleQuestionWakes(projection)) {
      projection = yield* readCommandProjection(threadId);
    }
    const storedQueuedRun =
      options?.queuedRunId === undefined
        ? nextQueuedRun(projection)
        : projection.runs.find(
            (run) => run.id === options.queuedRunId && run.status === "queued",
          );
    if (storedQueuedRun === undefined) {
      return;
    }
    const queuedMessage = projection.messages.find(
      (candidate) => candidate.id === storedQueuedRun.userMessageId,
    );
    const modelSelection = queuedRunModelSelection(projection, storedQueuedRun);
    const queuedRun = {
      ...storedQueuedRun,
      modelSelection,
      providerInstanceId: modelSelection.instanceId,
    };
    // A limited provider would fail and consume every waiting message.
    if (
      usageLimitHoldsQueue(
        projection,
        queuedRun.providerInstanceId,
        options?.userStarted === true ? undefined : yield* DateTime.now,
      )
    ) {
      return;
    }
    return { projection, queuedRun, queuedMessage } satisfies QueuedRunCandidate;
  });
  return { selectQueuedRun };
};
