import type { SessionId } from "@mp-lb/simplcode-sessions"

/** A chat was archived; unarchiving it undoes that. */
type ChatArchivedEvent = {
  readonly eventType: "chat.archived"
  readonly details: { readonly sessionId: SessionId }
}

/** A chat was pinned; unpinning it undoes that. */
type ChatPinnedEvent = {
  readonly eventType: "chat.pinned"
  readonly details: { readonly sessionId: SessionId }
}

/** A chat was unpinned; pinning it back where it was undoes that. */
type ChatUnpinnedEvent = {
  readonly eventType: "chat.unpinned"
  readonly details: {
    readonly sessionId: SessionId
    readonly pinPosition: number | null
  }
}

/**
 * Something the user did that can be undone, in our event schema
 * (`fm read standards/event-schema.md --store mp-lb/fssstack`), with what
 * undoing it needs in `details`.
 */
export type UndoEvent = {
  readonly id: string
  readonly timestamp: string
} & (ChatArchivedEvent | ChatPinnedEvent | ChatUnpinnedEvent)
