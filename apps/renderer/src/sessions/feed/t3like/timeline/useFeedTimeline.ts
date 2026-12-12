import type { PendingRequest, FeedState } from "@mp-lb/simplkode-sessions"
import { useMemo } from "react"
import {
  useIncrementalTimelineRows,
  useStableRows,
} from "../components/chat/useTimelineRows"
import {
  deriveAvailableRevertTurnCounts,
  hasThreadStartCheckpoint,
} from "../components/ChatView.logic"
import { useTimelineEntries } from "../useTimelineEntries"
import type { FeedTimeline } from "./FeedTimeline"
import { toPendingApprovalRequestIds } from "./toPendingApprovalRequestIds"
import { toPendingApprovals } from "./toPendingApprovals"
import { toTimelineSubagents } from "./toTimelineSubagents"
import { useFeedRunState } from "./useFeedRunState"
import { useTimelineDisclosures } from "./useTimelineDisclosures"

/**
 * T3's timeline rows for a session, derived as T3's timeline derives them,
 * with T3's default tool call visibility. Inputs are memoized: the row hooks
 * compare them by identity.
 */
export function useFeedTimeline(
  sessionId: string,
  feed: FeedState,
  requests: ReadonlyArray<PendingRequest>
): FeedTimeline {
  const timelineEntries = useTimelineEntries(sessionId, feed)
  const disclosures = useTimelineDisclosures(sessionId)
  const runState = useFeedRunState(feed)
  const pendingApprovalRequestIds = useMemo(
    () => toPendingApprovalRequestIds(requests),
    [requests]
  )
  const pendingApprovals = useMemo(
    () => toPendingApprovals(feed, requests),
    [feed, requests]
  )
  const subagents = useMemo(() => toTimelineSubagents(feed), [feed])
  const availableRevertTurnCounts = useMemo(
    () => deriveAvailableRevertTurnCounts(feed),
    [feed]
  )

  const rawRows = useIncrementalTimelineRows(sessionId, {
    timelineEntries,
    pendingApprovalRequestIds,
    latestRun: runState.latestRun,
    usageLimitRunId: runState.usageLimitRunId,
    runningRunId: runState.runningRunId,
    expandedRunIds: disclosures.expandedRunIds,
    expandedAttemptIds: disclosures.expandedAttemptIds,
    expandedWorkGroupIds: disclosures.expandedWorkGroupIds,
    isWorking: runState.isWorking,
    runlessWorkActive: runState.runlessWorkActive,
    activeTurnStartedAt: runState.activeTurnStartedAt,
    toolCallVisibility: "showAll",
    // Every provider simplkode runs can rewind its conversation; the engine refuses one that can't.
    supportsConversationRollback: true,
    threadStartCheckpointAvailable: hasThreadStartCheckpoint(
      feed,
      feed.hasMoreHistory
    ),
    availableRevertTurnCounts,
  })

  return {
    rows: useStableRows(rawRows, sessionId),
    runState,
    disclosures,
    pendingApprovals,
    subagents,
  }
}
