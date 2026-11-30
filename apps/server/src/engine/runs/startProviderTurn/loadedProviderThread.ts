import type { ContextHandoff, ProviderThread, TurnItem } from "@mp-lb/simplcode-contracts";
import type { HandoffContext } from "./handoffContextForThread.ts";
import type { RetryHandoff } from "./prepareRetryHandoff.ts";

/** The provider thread a turn starts on, and the handoffs loading it settled on. */
export interface LoadedProviderThread {
  readonly providerThread: ProviderThread;
  /** The handoffs to deliver: the run's pending ones, with a recovery summary after a fallback. */
  readonly effectiveHandoffs: ReadonlyArray<ContextHandoff>;
  /** Whether resuming fell back to a fresh native session holding a recovery summary. */
  readonly resumeFellBack: boolean;
  /** The recovery summary's turn item, shown once the running transition commits. */
  readonly recoveryTurnItem: TurnItem | undefined;
  /** The context a resumed thread was measured with, reused by the start. */
  readonly resumedHandoffContext: HandoffContext | undefined;
  readonly resumedRetryHandoff: RetryHandoff | undefined;
}
