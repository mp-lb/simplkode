import * as Schema from "effect/Schema";

/** How long a session's title may be. */
export const SESSION_TITLE_MAX_LENGTH = 120;

/** A title someone gives a session: not blank, and not too long to show. */
export const SessionTitle = Schema.Trimmed.check(
  Schema.isNonEmpty(),
  Schema.isMaxLength(SESSION_TITLE_MAX_LENGTH),
);
