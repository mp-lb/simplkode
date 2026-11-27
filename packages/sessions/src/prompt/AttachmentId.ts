import * as Schema from "effect/Schema";

/** Identifies a file the user attached to a prompt. */
export const AttachmentId = Schema.NonEmptyString.pipe(
  Schema.brand("AttachmentId"),
);
export type AttachmentId = typeof AttachmentId.Type;
