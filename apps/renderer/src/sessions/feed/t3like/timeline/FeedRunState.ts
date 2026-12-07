import type { RunId } from "@mp-lb/simplkode-contracts"
import type { ThreadRunSummary } from "../client-runtime/state/models"

/** What T3's chat view tells its timeline about the session's runs. */
export type FeedRunState = {
  /** The run the activity rows follow (T3's activity run). */
  latestRun: ThreadRunSummary | null
  runningRunId: RunId | null
  isWorking: boolean
  runlessWorkActive: boolean
  /** When the working timer starts. */
  activeTurnStartedAt: string | null
  /** The usage-limited run whose failure row the recovery notice replaces. */
  usageLimitRunId: RunId | null
  /** Shown instead of "Thinking" while the provider launches. */
  providerStartingLabel: string | null
  providerStarting: ThreadRunSummary["providerStarting"] | null
}
