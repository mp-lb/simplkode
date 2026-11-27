import * as Schema from "effect/Schema";
import { Attachment } from "../prompt/Attachment.ts";

/** A prompt the user sent. */
export const UserEntry = Schema.Struct({
  type: Schema.Literal("user"),
  id: Schema.String,
  at: Schema.String,
  text: Schema.String,
  attachments: Schema.Array(Attachment),
});
export type UserEntry = typeof UserEntry.Type;
