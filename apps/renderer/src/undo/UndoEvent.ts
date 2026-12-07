import type { SessionId } from "@mp-lb/simplcode-sessions"

/** A chat was archived; unarchiving it undoes that. */
type ChatArchivedEvent = {
  readonly eventType: "chat.archived"
  readonly details: { readonly sessionId: SessionId }
}

/**
 * Something the user did that can be undone, in our event schema
 * (`fm read standards/event-schema.md --store mp-lb/fssstack`), with what
 * undoing it needs in `details`.
 */
export type UndoEvent = {
  readonly id: string
  readonly timestamp: string
} & ChatArchivedEvent
