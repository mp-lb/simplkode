import * as Schema from "effect/Schema";
import { AttachmentId } from "./AttachmentId.ts";

/** What the user sends: text, and files uploaded beforehand. */
export const Prompt = Schema.Struct({
  text: Schema.String,
  attachments: Schema.Array(AttachmentId),
});
export type Prompt = typeof Prompt.Type;
