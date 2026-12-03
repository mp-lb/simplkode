import type { FeedState } from "@mp-lb/simplcode-sessions"
import { m } from "../i18n/messages"
import {
  deriveLatestThreadRun,
  deriveRunlessWorkStartedAt,
  deriveThreadActivityRun,
  deriveThreadStructureRuntime,
} from "../client-runtime/state/threadExecution"
import { deriveTimelineWorking } from "../components/ChatView.logic"
import { deriveActiveWorkStartedAt, derivePhase } from "../session-logic"
import { defaultProviderDrivers } from "./defaultProviderDrivers"
import type { FeedRunState } from "./FeedRunState"
import { toThreadStructure } from "./toThreadStructure"

/**
 * The run inputs of T3's timeline, derived from the feed state as T3's chat
 * view derives them from its thread. Simplcode sends nothing optimistically,
 * so no send is ever busy and the timer has no local start.
 */
export function deriveFeedRunState(feed: FeedState): FeedRunState {
  const structure = toThreadStructure(feed)
  const latestRun = deriveThreadActivityRun(structure, defaultProviderDrivers)
  const runtime = deriveThreadStructureRuntime(structure)
  const runlessWorkStartedAt = deriveRunlessWorkStartedAt(structure)
  const providerStartingRun =
    latestRun?.providerStartingLabelMsg !== undefined ? latestRun : null

  return {
    latestRun,
    runningRunId: runtime?.activeRunId ?? null,
    isWorking: deriveTimelineWorking({
      phase: derivePhase(runtime),
      isSendBusy: false,
      isCompacting: false,
      runlessWorkStartedAt,
    }),
    runlessWorkActive: runlessWorkStartedAt !== null,
    activeTurnStartedAt:
      deriveActiveWorkStartedAt(latestRun, runtime, null) ??
      runlessWorkStartedAt,
    usageLimitRunId:
      runtime?.status === "failed" && runtime.lastErrorClass === "usage_limit"
        ? (deriveLatestThreadRun(structure)?.runId ?? null)
        : null,
    providerStartingLabel: providerStartingRun?.providerStartingLabelMsg
      ? m(providerStartingRun.providerStartingLabelMsg)
      : null,
    providerStarting: providerStartingRun?.providerStarting ?? null,
  }
}
