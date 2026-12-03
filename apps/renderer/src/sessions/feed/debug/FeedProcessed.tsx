import type { FeedProps } from "../FeedProps"
import { useFeedState } from "../t3like/useFeedState"
import { TimelineRowLogs } from "./TimelineRowLogs"

/** Debug view: T3's timeline rows, built from the feed data. */
export function FeedProcessed({ transcript }: FeedProps) {
  const feed = useFeedState(transcript.session.id)
  if (feed === null) return null

  return <TimelineRowLogs transcript={transcript} feed={feed} />
}
