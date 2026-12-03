import type { RunAttemptId, RunId } from "@mp-lb/simplcode-contracts"

/** Which folds and tool groups of the timeline are open, and their toggles. */
export type TimelineDisclosures = {
  expandedRunIds: ReadonlySet<RunId>
  expandedAttemptIds: ReadonlySet<RunAttemptId>
  expandedWorkGroupIds: ReadonlySet<string>
  onToggleTurnFold: (runId: RunId) => void
  onToggleAttemptFold: (attemptId: RunAttemptId) => void
  onToggleWorkGroup: (groupId: string) => void
}
