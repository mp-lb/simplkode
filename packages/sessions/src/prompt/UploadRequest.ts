import * as Schema from "effect/Schema";

/** Describes a file the user wants to attach, before its bytes are sent. */
export const UploadRequest = Schema.Struct({
  name: Schema.String,
  mimeType: Schema.String,
  sizeBytes: Schema.Number,
});
export type UploadRequest = typeof UploadRequest.Type;
