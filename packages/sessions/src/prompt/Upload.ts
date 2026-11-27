import * as Schema from "effect/Schema";
import { Attachment } from "./Attachment.ts";

/**
 * A prepared upload. POST the file's bytes to `uploadUrl` (relative to the
 * server's base URL), then put `attachment.id` in a prompt.
 */
export const Upload = Schema.Struct({
  attachment: Attachment,
  uploadUrl: Schema.String,
});
export type Upload = typeof Upload.Type;
