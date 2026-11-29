import * as Effect from "effect/Effect";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import {
  isHandoffSourceRun,
  lastDeliveredRunForProviderThread,
} from "../../providerSessions/providerThreadSelection.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type {
  QueuedHandoffPlan,
  QueuedProviderPlan,
  QueuedRunStartTarget,
} from "./queuedRunStartTypes.ts";

/**
 * Carrying context over to a queued run's provider thread: resuming the active native thread
 * across instances, or preparing a handoff of the runs the target thread hasn't seen.
 */
export const makePrepareQueuedHandoff = (ctx: OrchestratorContext) => {
  const { commandPolicy, contextHandoffService, readHandoffItems } = ctx;
  const prepareQueuedHandoff = Effect.fnUntraced(function* (
    { threadId, projection, queuedRun, commandId, now }: QueuedRunStartTarget,
    {
      targetAdapter,
      freshContext,
      activeProviderThread,
      contextBoundary,
      queuedProviderThread,
      switchPlan,
    }: QueuedProviderPlan,
  ) {
    const canResumeAcrossInstances =
      !freshContext &&
      switchPlan?.instanceChanged === true &&
      switchPlan.transition.type === "restart_and_resume" &&
      activeProviderThread !== undefined &&
      activeProviderThread.nativeThreadRef !== null;
    const deliveryProviderThread = canResumeAcrossInstances
      ? {
          ...queuedProviderThread,
          status: activeProviderThread.status,
          nativeThreadRef: activeProviderThread.nativeThreadRef,
          nativeConversationHeadRef: activeProviderThread.nativeConversationHeadRef,
          nativeMetadata: activeProviderThread.nativeMetadata,
        }
      : queuedProviderThread;
    const targetCapabilities = yield* targetAdapter.getCapabilities().pipe(
      Effect.mapError(
        (cause) =>
          new OrchestratorDispatchError({
            commandId,
            commandType: "message.dispatch",
            cause,
          }),
      ),
    );
    const latestHandoffRun = projection.runs.findLast(isHandoffSourceRun);
    const targetLastCompletedRun = lastDeliveredRunForProviderThread(
      projection,
      queuedProviderThread.id,
    );
    const coveredRuns =
      freshContext ||
      canResumeAcrossInstances ||
      latestHandoffRun === undefined ||
      latestHandoffRun.providerInstanceId === queuedRun.providerInstanceId
        ? []
        : projection.runs.filter(
            (run) =>
              isHandoffSourceRun(run) &&
              run.ordinal >= contextBoundary &&
              run.ordinal > (targetLastCompletedRun?.ordinal ?? 0) &&
              run.ordinal <= latestHandoffRun.ordinal,
          );
    const needsFullContext = deliveryProviderThread.nativeThreadRef === null;
    const handoffStrategy = needsFullContext
      ? ("full_thread_summary" as const)
      : ("delta_since_target_last_seen" as const);
    if (coveredRuns.length > 0) {
      yield* commandPolicy.ensureContextHandoff({
        commandId,
        threadId,
        providerInstanceId: queuedRun.providerInstanceId,
        capabilities: targetCapabilities,
        strategy: needsFullContext ? "full_thread_summary" : "delta_context",
      });
    }
    const handoff =
      coveredRuns.length === 0 || latestHandoffRun === undefined
        ? null
        : yield* contextHandoffService
            .prepareProviderHandoff({
              threadId,
              targetRunId: queuedRun.id,
              fromProviderThreadIds: Array.from(
                new Set(
                  coveredRuns.flatMap((run) =>
                    run.providerThreadId === null ? [] : [run.providerThreadId],
                  ),
                ),
              ),
              toProviderThreadId: queuedProviderThread.id,
              fromProviderInstanceId: latestHandoffRun.providerInstanceId,
              toProviderInstanceId: queuedRun.providerInstanceId,
              coveredRunOrdinals: {
                from: coveredRuns[0]!.ordinal,
                to: coveredRuns.at(-1)!.ordinal,
              },
              runs: projection.runs,
              strategy: handoffStrategy,
              items: yield* readHandoffItems(
                threadId,
                coveredRuns.map((run) => run.id),
              ),
              createdAt: now,
            })
            .pipe(
              Effect.mapError(
                (cause) =>
                  new OrchestratorDispatchError({
                    commandId,
                    commandType: "message.dispatch",
                    cause,
                  }),
              ),
            );
    return {
      canResumeAcrossInstances,
      deliveryProviderThread,
      coveredRuns,
      handoff,
    } satisfies QueuedHandoffPlan;
  });
  return { prepareQueuedHandoff };
};
