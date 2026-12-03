import type { MessagesTimelineRow } from "../components/chat/MessagesTimeline.logic"
import type { TimelineSubagent } from "../components/chat/timelineRowContext"
import type { PendingApproval } from "../session-logic"
import type { FeedRunState } from "./FeedRunState"
import type { TimelineDisclosures } from "./TimelineDisclosures"

/**
 * A session's T3 timeline rows, with the run state and disclosures behind
 * them, and what the rows read beside them: the approvals waiting and the
 * subagents' latest state.
 */
export type FeedTimeline = {
  rows: MessagesTimelineRow[]
  runState: FeedRunState
  disclosures: TimelineDisclosures
  pendingApprovals: ReadonlyArray<PendingApproval>
  subagents: ReadonlyArray<TimelineSubagent>
}
