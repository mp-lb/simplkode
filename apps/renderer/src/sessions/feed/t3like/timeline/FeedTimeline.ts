import type { MessagesTimelineRow } from "../components/chat/MessagesTimeline.logic"
import type { FeedRunState } from "./FeedRunState"
import type { TimelineDisclosures } from "./TimelineDisclosures"

/** A session's T3 timeline rows, with the run state and disclosures behind them. */
export type FeedTimeline = {
  rows: MessagesTimelineRow[]
  runState: FeedRunState
  disclosures: TimelineDisclosures
}
