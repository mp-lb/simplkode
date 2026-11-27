import * as Schema from "effect/Schema";
import { AttachmentId } from "./AttachmentId.ts";

/**
 * A prepared upload. POST the file's bytes to `uploadUrl` (relative to the
 * server's base URL), then put `attachmentId` in a prompt. `kind` says whether
 * the model will see the file as an image.
 */
export const Upload = Schema.Struct({
  attachmentId: AttachmentId,
  kind: Schema.Literals(["image", "file"]),
  uploadUrl: Schema.String,
});
export type Upload = typeof Upload.Type;
