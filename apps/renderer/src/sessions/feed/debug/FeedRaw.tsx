import type { FeedProps } from "../FeedProps"
import { DebugLog } from "./DebugLog"

/**
 * Debug view: what the T3-like feed is built from, as the server sends it.
 * Each turn item is one record; the runs and the rest follow.
 */
export function FeedRaw({ feedWindow }: FeedProps) {
  const { visibleTurnItems, ...structure } = feedWindow.feed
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
