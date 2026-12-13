import * as Schema from "effect/Schema";
import { DraftFields } from "./DraftFields.ts";
import { DraftIdInput } from "./DraftIdInput.ts";
import { DraftPrompt } from "./DraftPrompt.ts";

/** Input schema for the `update_draft` MCP tool: only the fields given change. */
export const UpdateDraftInput = Schema.Struct({
  draftId: DraftIdInput,
  prompt: Schema.optional(DraftPrompt),
  ...DraftFields.fields,
});
export type UpdateDraftInput = typeof UpdateDraftInput.Type;
