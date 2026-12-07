import * as Effect from "effect/Effect";
import type { ContextHandoff, ProviderThread, RunId } from "@mp-lb/simplkode-contracts";
import {
  OrchestratorDispatchError,
  OrchestratorProjectionError,
} from "../../commands/OrchestratorErrors.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type {
  QueuedHandoffPlan,
  QueuedProviderPlan,
  QueuedRunStartTarget,
} from "./queuedRunStartTypes.ts";

function appendContextHandoffId(
  handoffIds: ProviderThread["handoffIds"],
  handoffId: ContextHandoff["id"] | null,
): ProviderThread["handoffIds"] {
  return handoffId === null ? handoffIds : Array.from(new Set([...handoffIds, handoffId]));
}

/**
 * Preparing where a queued run executes: its checkpoint scope in the thread's current
 * directory, its provider session and thread, and whether the queue delivered it explicitly.
 */
export const makePrepareQueuedExecution = (ctx: OrchestratorContext) => {
  const {
    checkpointService,
    projectionStore,
    providerAdapters,
    providerSessionIdFor,
    runtimePolicy,
  } = ctx;
  const prepareQueuedExecution = Effect.fnUntraced(function* (
    {
      threadId,
      projection,
      queuedRun,
      ordinal,
      commandId,
      rootNode,
      storedCheckpointScope,
      now,
    }: QueuedRunStartTarget,
    { queuedProviderThread, switchPlan }: QueuedProviderPlan,
    { canResumeAcrossInstances, deliveryProviderThread, handoff }: QueuedHandoffPlan,
    endedRunId: RunId | undefined,
  ) {
    const mapQueuedStartError = Effect.mapError(
      (cause: unknown) =>
        new OrchestratorDispatchError({
          commandId,
          commandType: "message.dispatch",
          cause,
        }),
    );
    const executionCwd =
      storedCheckpointScope !== undefined &&
      storedCheckpointScope.cwd === projection.thread.cwd
        ? storedCheckpointScope.cwd
        : yield* runtimePolicy
            .resolve({ thread: projection.thread, modelSelection: queuedRun.modelSelection })
            .pipe(
              Effect.map(
                (resolvedRuntimePolicy) =>
                  resolvedRuntimePolicy.cwd ?? projection.thread.cwd ?? process.cwd(),
              ),
              mapQueuedStartError,
            );
    // The thread may have moved between worktree and checkout while this message waited.
    const reusableCheckpointScope =
      storedCheckpointScope?.cwd === executionCwd ? storedCheckpointScope : undefined;
    const checkpointScope =
      reusableCheckpointScope ??
      (yield* checkpointService
        .prepareRootRunScope({
          threadId,
          runId: queuedRun.id,
          rootNodeId: rootNode.id,
          providerThreadId: queuedProviderThread.id,
          cwd: executionCwd,
          createdAt: now,
        })
        .pipe(mapQueuedStartError));
    const providerSessionId =
      (!canResumeAcrossInstances &&
      queuedProviderThread.providerSessionId !== null &&
      !switchPlan?.releaseProviderSessionIds.includes(queuedProviderThread.providerSessionId)
        ? queuedProviderThread.providerSessionId
        : null) ??
      (yield* providerAdapters.get(queuedRun.providerInstanceId).pipe(
        Effect.flatMap((adapter) =>
          providerSessionIdFor({
            adapter,
            providerInstanceId: queuedRun.providerInstanceId,
            threadId,
          }),
        ),
        Effect.mapError(
          (cause) =>
            new OrchestratorDispatchError({
              commandId,
              commandType: "message.dispatch",
              cause,
            }),
        ),
      ));
    const providerThread: ProviderThread = {
      ...deliveryProviderThread,
      providerSessionId,
      status: deliveryProviderThread.status === "error" ? "error" : "not_loaded",
      firstRunOrdinal: queuedProviderThread.firstRunOrdinal ?? ordinal,
      lastRunOrdinal: ordinal,
      handoffIds: appendContextHandoffId(queuedProviderThread.handoffIds, handoff?.id ?? null),
      updatedAt: now,
    };
    // Resume can clear the hold before the stopped run ends; its Stop marker still makes the drain explicit.
    const queueDelivery =
      endedRunId === undefined ||
      queuedRun.queueHeld === true ||
      (yield* projectionStore
        .getThreadRecords(threadId, ["turnItems"], {
          turnItemTypes: ["run_interrupt_request"],
          turnItemRunIds: [endedRunId],
        })
        .pipe(
          Effect.map(({ turnItems }) => turnItems.length > 0),
          Effect.mapError((cause) => new OrchestratorProjectionError({ threadId, cause })),
        ))
        ? "explicit-queue"
        : "automatic-queue";
    return { reusableCheckpointScope, checkpointScope, providerThread, queueDelivery } as const;
  });
  return { prepareQueuedExecution };
};

export type QueuedExecution = Effect.Success<
  ReturnType<ReturnType<typeof makePrepareQueuedExecution>["prepareQueuedExecution"]>
>;
