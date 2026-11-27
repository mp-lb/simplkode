import * as Schema from "effect/Schema";

/** Something that happened to the session, such as an error or being stopped. */
export const NoticeEntry = Schema.Struct({
  type: Schema.Literal("notice"),
  id: Schema.String,
  at: Schema.String,
  tone: Schema.Literals(["info", "error"]),
  text: Schema.String,
});
export type NoticeEntry = typeof NoticeEntry.Type;
