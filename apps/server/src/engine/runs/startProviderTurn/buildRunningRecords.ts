import type * as DateTime from "effect/DateTime";
import type {
  ExecutionNode,
  ProviderThread,
  Run,
  RunAttempt,
} from "@mp-lb/simplkode-contracts";
import type { HandoffContext } from "./handoffContextForThread.ts";
import type { TurnStart } from "./turnStartState.ts";

/** The provider thread, run, attempt and root node as they are once the turn is running. */
export const buildRunningRecords = (
  turnStart: TurnStart,
  loadedProviderThread: ProviderThread,
  handoffContext: HandoffContext,
  now: DateTime.Utc,
) => {
  const { projection, run, rootNode, attempt, providerThread, providerSessionId } = turnStart;
  const { session } = turnStart;
  const { handoffUsage } = handoffContext;
  const runningProviderThread: ProviderThread = {
    ...loadedProviderThread,
    contextUsage: handoffUsage,
    id: providerThread.id,
    driver: session.driver,
    providerInstanceId: run.providerInstanceId,
    providerSessionId,
    appThreadId: projection.thread.id,
    ownerNodeId: providerThread.ownerNodeId,
    firstRunOrdinal: providerThread.firstRunOrdinal ?? run.ordinal,
    lastRunOrdinal: run.ordinal,
    handoffIds: providerThread.handoffIds,
    status: "active",
    createdAt: providerThread.createdAt,
    updatedAt: now,
  };
  const runningRun: Run = {
    ...run,
    status: "running",
    startedAt: run.startedAt ?? now,
  };
  const runningAttempt: RunAttempt = {
    ...attempt,
    ...(runningProviderThread.nativeThreadRef?.nativeId == null
      ? {}
      : { nativeThreadId: runningProviderThread.nativeThreadRef.nativeId }),
    status: "running",
    startedAt: now,
  };
  const runningRootNode: ExecutionNode = {
    ...rootNode,
    status: "running",
    startedAt: now,
  };
  return { runningProviderThread, runningRun, runningAttempt, runningRootNode };
};

export type RunningRecords = ReturnType<typeof buildRunningRecords>;
