import * as Effect from "effect/Effect";
import type { ProviderThread } from "@mp-lb/simplcode-contracts";
import { modelSelectionsEqual } from "@mp-lb/simplcode-shared/model";
import { contextBoundaryOrdinal } from "../../providerSessions/contextBoundary.ts";
import { OrchestratorDispatchError } from "../../commands/OrchestratorErrors.ts";
import { followsCurrentConversation } from "../queueHelpers.ts";
import {
  dispatchProviderThread,
  providerThreadPredatesBoundary,
  rootProviderThreadsForProvider,
} from "../../providerSessions/providerThreadSelection.ts";
import type { OrchestratorContext } from "../../commands/orchestratorContext.ts";
import type { QueuedProviderPlan, QueuedRunStartTarget } from "./queuedRunStartTypes.ts";

/**
 * Picking the provider thread a queued run starts on (the one it reserved, the current
 * conversation's, or a new one) and planning the provider switch that takes the thread there.
 */
export const makePlanQueuedProviderThread = (ctx: OrchestratorContext) => {
  const { idAllocator, providerAdapters, providerSwitchService } = ctx;
  const planQueuedProviderThread = Effect.fnUntraced(function* ({
    threadId,
    projection,
    queuedRun,
    queuedMessage,
    ordinal,
    commandId,
    storedProviderThread,
    now,
  }: QueuedRunStartTarget) {
    const targetAdapter = yield* providerAdapters.get(queuedRun.providerInstanceId).pipe(
      Effect.mapError(
        (cause) =>
          new OrchestratorDispatchError({
            commandId,
            commandType: "message.dispatch",
            cause,
          }),
      ),
    );
    const followsCurrent = followsCurrentConversation(queuedMessage);
    const freshContext = queuedRun.freshContext === true;
    const activeProviderThread = dispatchProviderThread(projection, queuedMessage, freshContext);
    const contextBoundary = freshContext ? ordinal : contextBoundaryOrdinal(projection);
    // A run queued before a fresh run started is bound to the conversation that run left behind.
    const followsLatestContext =
      !freshContext &&
      (followsCurrent ||
        storedProviderThread.providerInstanceId !== queuedRun.providerInstanceId ||
        providerThreadPredatesBoundary(storedProviderThread, contextBoundary));
    const targetProviderThread = followsLatestContext
      ? activeProviderThread?.providerInstanceId === queuedRun.providerInstanceId &&
        !providerThreadPredatesBoundary(activeProviderThread, contextBoundary)
        ? activeProviderThread
        : rootProviderThreadsForProvider(projection, queuedRun.providerInstanceId)[0]
      : freshContext &&
          // The reserved row belongs to the instance the run queued on, which may have changed.
          (storedProviderThread.providerInstanceId !== queuedRun.providerInstanceId ||
            storedProviderThread.firstRunOrdinal !== null ||
            storedProviderThread.nativeThreadRef !== null)
        ? undefined
        : storedProviderThread;
    const queuedProviderThread: ProviderThread = targetProviderThread ?? {
      id: idAllocator.derive.providerThread({
        driver: targetAdapter.driver,
        // The queue reserved `pending:<run>` for this run; another run may have taken it. An edit
        // that moved the run to another instance of the same driver must not replace that row.
        nativeThreadId: freshContext
          ? `pending:${queuedRun.id}:fresh`
          : storedProviderThread.providerInstanceId === queuedRun.providerInstanceId
            ? `pending:${queuedRun.id}`
            : `pending:${queuedRun.id}:${queuedRun.providerInstanceId}`,
      }),
      driver: targetAdapter.driver,
      providerInstanceId: queuedRun.providerInstanceId,
      providerSessionId: null,
      appThreadId: threadId,
      ownerNodeId: null,
      nativeThreadRef: null,
      nativeConversationHeadRef: null,
      status: "not_loaded",
      firstRunOrdinal: null,
      lastRunOrdinal: null,
      handoffIds: [],
      createdAt: now,
      updatedAt: now,
    };
    const selectionChanged = !modelSelectionsEqual(
      projection.thread.modelSelection,
      queuedRun.modelSelection,
    );
    // The picker may already have moved ahead of the native conversation.
    const switchFromActiveProvider =
      followsCurrent &&
      activeProviderThread !== undefined &&
      activeProviderThread.providerInstanceId !== queuedRun.providerInstanceId;
    const switchPlan =
      selectionChanged || switchFromActiveProvider
        ? yield* providerSwitchService
            .plan({
              projection: switchFromActiveProvider
                ? {
                    ...projection,
                    thread: {
                      ...projection.thread,
                      modelSelection: {
                        ...projection.thread.modelSelection,
                        instanceId: activeProviderThread.providerInstanceId,
                      },
                    },
                  }
                : projection,
              targetModelSelection: queuedRun.modelSelection,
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
            )
        : null;
    return {
      targetAdapter,
      freshContext,
      activeProviderThread,
      contextBoundary,
      queuedProviderThread,
      selectionChanged,
      switchPlan,
    } satisfies QueuedProviderPlan;
  });
  return { planQueuedProviderThread };
};
