import type { Entry } from "@mp-lb/simplcode-sessions"

/**
 * One row of the T3-like feed, shaped after T3 Code's `MessagesTimelineRow`
 * (apps/web/src/components/chat/MessagesTimeline.logic.ts). Kinds are added as
 * their T3 rows are ported; until then a transcript entry is its own row.
 */
export type TimelineRow =
  | { kind: "entry"; id: string; entry: Entry }
  | {
      kind: "working"
      id: string
      createdAt: string | null
      /** A running compaction owns the working row. */
      compacting?: true
    }
