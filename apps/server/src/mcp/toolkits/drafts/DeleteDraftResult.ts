import * as Schema from "effect/Schema";

/** The draft `delete_draft` deleted. */
export const DeleteDraftResult = Schema.Struct({
  draftId: Schema.String,
  ref: Schema.String,
  label: Schema.String,
});
export type DeleteDraftResult = typeof DeleteDraftResult.Type;
