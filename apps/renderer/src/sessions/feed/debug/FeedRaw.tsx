import type { FeedProps } from "../FeedProps"
import { useFeedState } from "../t3like/useFeedState"
import { DebugLog } from "./DebugLog"

/**
 * Debug view: what the T3-like feed is built from, as the server sends it.
 * Each turn item is one record; the runs and the rest follow.
 */
export function FeedRaw({ transcript }: FeedProps) {
  const feed = useFeedState(transcript.session.id)
  if (feed === null) return null

  const { visibleTurnItems, ...structure } = feed
  return (
    <>
      {visibleTurnItems.map((row) => (
        <DebugLog
          key={row.item.id}
          label={`${row.item.type} ${row.item.id}`}
          value={row}
        />
      ))}
      <DebugLog
        label="thread, runs, attempts, nodes, plans, provider records"
        value={structure}
      />
    </>
  )
}
