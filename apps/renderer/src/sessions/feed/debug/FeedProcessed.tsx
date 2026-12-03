import type { FeedProps } from "../FeedProps"
import { useFeedState } from "../t3like/useFeedState"
import { TimelineEntryLogs } from "./TimelineEntryLogs"

/** Debug view: T3's timeline entries, built from the feed data. */
export function FeedProcessed({ transcript }: FeedProps) {
  const feed = useFeedState(transcript.session.id)
  if (feed === null) return null

  return <TimelineEntryLogs sessionId={transcript.session.id} feed={feed} />
}
