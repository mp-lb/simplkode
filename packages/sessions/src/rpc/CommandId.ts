import * as Schema from "effect/Schema";

/**
 * An id the client makes for one command (a random UUID), so sending it
 * again is safe: the computer does it once and answers repeats the same
 * way. Without one, a command can't tell a retry from a second request.
 */
export const CommandId = Schema.NonEmptyString.check(
  Schema.isMaxLength(64),
).pipe(Schema.brand("CommandId"));
export type CommandId = typeof CommandId.Type;
