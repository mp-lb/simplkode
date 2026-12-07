import type { Run, ThreadProjection } from "@mp-lb/simplkode-contracts";
import {
  backgroundWorkHoldsCompletion,
  derivePendingBackgroundWork,
} from "@mp-lb/simplkode-shared/enginePendingBackgroundWork";

/**
 * Whether a thread's agent, its latest run over, waits on background work it
 * started, as the thread list works it out.
 */
export const waitsOnBackgroundWork = (
  projection: ThreadProjection,
  latestRun: Run | undefined,
): boolean =>
  backgroundWorkHoldsCompletion(
    derivePendingBackgroundWork({
      latestRun,
      providerThreads: projection.providerThreads,
      turnItems: projection.turnItems,
      activeProviderThreadId: projection.thread.activeProviderThreadId,
      runs: projection.runs,
    }),
  );
