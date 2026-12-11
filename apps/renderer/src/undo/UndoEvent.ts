import type { SessionId } from "@mp-lb/simplkode-sessions"

/** A chat was archived; unarchiving it undoes that. */
type ChatArchivedEvent = {
  readonly eventType: "chat.archived"
  readonly details: { readonly sessionId: SessionId }
}

/** Several chats were archived at once; unarchiving them undoes that. */
type ChatsArchivedEvent = {
  readonly eventType: "chats.archived"
  readonly details: { readonly sessionIds: ReadonlyArray<SessionId> }
}

/**
 * A chat was snoozed until `until` with `note`; its earlier snooze (or none)
 * and snooze note undo that.
 */
type ChatSnoozedEvent = {
  readonly eventType: "chat.snoozed"
  readonly details: {
    readonly sessionId: SessionId
    readonly until: string
    readonly note: string
    readonly previousUntil: string | null
    readonly previousNote: string
  }
}

/** A snoozed chat was woken; snoozing it until `snoozedUntil` again undoes that. */
type ChatWokenEvent = {
  readonly eventType: "chat.woken"
  readonly details: {
    readonly sessionId: SessionId
    readonly snoozedUntil: string
  }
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

/** Several chats were unpinned at once; pinning each back where it was undoes that. */
type ChatsUnpinnedEvent = {
  readonly eventType: "chats.unpinned"
  readonly details: {
    readonly chats: ReadonlyArray<{
      readonly sessionId: SessionId
      readonly pinPosition: number | null
    }>
  }
}

/**
 * Something the user did that can be undone, in our event schema (see the
 * `fssstack-backend` skill), with what undoing it needs in `details`.
 */
export type UndoEvent = {
  readonly id: string
  readonly timestamp: string
} & (
  | ChatArchivedEvent
  | ChatsArchivedEvent
  | ChatSnoozedEvent
  | ChatWokenEvent
  | ChatPinnedEvent
  | ChatUnpinnedEvent
  | ChatsUnpinnedEvent
)
