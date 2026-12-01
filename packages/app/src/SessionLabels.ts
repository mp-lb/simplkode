import { SessionId } from "@mp-lb/simplcode-sessions";
import * as Schema from "effect/Schema";
import { Tag } from "./Tag.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/**
 * The app's own labels for a session. The sessions interface never sees
 * them: they only decide where the app shows the session.
 */
export const SessionLabels = Schema.Struct({
  id: SessionId,
  /** When the snooze ends, or null when the session isn't snoozed. */
  snoozedUntil: Schema.NullOr(UtcTimestamp),
  /** Whether the user has put the session away, like an archived email. */
  archived: Schema.Boolean,
  /** When the user pinned the session to the top, or null when it isn't pinned. */
  pinnedAt: Schema.NullOr(UtcTimestamp),
  /** The user's tags for the session, in the order added. Independent of the other labels. */
  tags: Schema.Array(Tag),
  /**
   * When the user last read the session, or null if never: an agent reply
   * since (the session's `lastReplyAt`) makes it unread.
   */
  readAt: Schema.NullOr(UtcTimestamp),
});
export type SessionLabels = typeof SessionLabels.Type;
