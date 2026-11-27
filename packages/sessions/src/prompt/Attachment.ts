import * as Schema from "effect/Schema";
import { AttachmentId } from "./AttachmentId.ts";

/** A file attached to a prompt. Images are shown to the model as images. */
export const Attachment = Schema.Struct({
  id: AttachmentId,
  kind: Schema.Literals(["image", "file"]),
  name: Schema.String,
  mimeType: Schema.String,
  sizeBytes: Schema.Number,
  /** Where to fetch the file, relative to the server's base URL. */
  url: Schema.String,
});
export type Attachment = typeof Attachment.Type;
