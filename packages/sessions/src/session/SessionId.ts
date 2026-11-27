import * as Schema from "effect/Schema";

/** Identifies one chat session. */
export const SessionId = Schema.NonEmptyString.pipe(Schema.brand("SessionId"));
export type SessionId = typeof SessionId.Type;
