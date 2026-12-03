import type { RunAttemptId, RunId } from "@mp-lb/simplcode-contracts"
import type { TimelineDisclosures } from "./TimelineDisclosures"
import { useToggleSet } from "./useToggleSet"

/**
 * The open turn folds, superseded attempts and tool groups of a session's
 * timeline: plain state, closed by default, as in T3's timeline.
 */
export function useTimelineDisclosures(sessionId: string): TimelineDisclosures {
  const [expandedRunIds, onToggleTurnFold] = useToggleSet<RunId>(sessionId)
  const [expandedAttemptIds, onToggleAttemptFold] =
    useToggleSet<RunAttemptId>(sessionId)
  const [expandedWorkGroupIds, onToggleWorkGroup] =
    useToggleSet<string>(sessionId)

  return {
    expandedRunIds,
    expandedAttemptIds,
    expandedWorkGroupIds,
    onToggleTurnFold,
    onToggleAttemptFold,
    onToggleWorkGroup,
  }
}
