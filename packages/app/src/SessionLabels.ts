import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";
import { SessionRepo } from "./SessionRepo.ts";
import { Tag } from "./Tag.ts";
import { UtcTimestamp } from "./UtcTimestamp.ts";

/** How long a session's notes may be. */
export const NOTES_MAX_LENGTH = 500;

/**
 * The app's own labels for a session. The sessions interface never sees
 * them: they only decide where the app shows the session.
 */
export const SessionLabels = Schema.Struct({
  id: SessionId,
  /** The chat whose agent created the draft this session started from. */
  draftedBy: Schema.optionalKey(SessionId),
  /** When the snooze ends, or null when the session isn't snoozed. */
  snoozedUntil: Schema.NullOr(UtcTimestamp),
  /** Whether the user has put the session away, like an archived email. */
  archived: Schema.Boolean,
  /** When the user archived the session, or null when it isn't archived (or predates this). */
  archivedAt: Schema.NullOr(UtcTimestamp),
  /** When the user pinned the session to the top, or null when it isn't pinned. */
  pinnedAt: Schema.NullOr(UtcTimestamp),
  /**
   * Where a pinned session sits among the pinned, lowest first, or null when
   * it isn't pinned. Any number: moving one between two others puts it
   * between their positions, so the order holds whatever is filtered out.
   */
  pinPosition: Schema.NullOr(Schema.Number),
  /** The user's tags for the session, in the order added. Independent of the other labels. */
  tags: Schema.Array(Tag),
  /**
   * The repos the session works on, in the order added; any number of
   * them, each in its own checkout or a worktree.
   */
  repos: Schema.Array(SessionRepo),
  /**
   * When the user last read the session, or null if never: an agent reply
   * since (the session's `lastReplyAt`) makes it unread.
   */
  readAt: Schema.NullOr(UtcTimestamp),
  /** The user's own plain-text notes on the session, for their reference; empty for none. */
  notes: Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)),
  /**
   * The user's note to themselves for when the snooze ends; empty for none.
   * It outlasts the snooze, so it's there once the session wakes, until the
   * next snooze, archiving or the user dismisses it.
   */
  snoozeNote: Schema.String.check(Schema.isMaxLength(NOTES_MAX_LENGTH)),
});
export type SessionLabels = typeof SessionLabels.Type;
