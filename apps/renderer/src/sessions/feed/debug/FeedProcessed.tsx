import type { FeedProps } from "../FeedProps"
import { TimelineRowLogs } from "./TimelineRowLogs"

/** Debug view: T3's timeline rows, built from the feed data. */
export function FeedProcessed({ transcript, feedWindow }: FeedProps) {
  return <TimelineRowLogs transcript={transcript} feed={feedWindow.feed} />
}
