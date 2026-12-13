import * as Schema from "effect/Schema";
import { DraftIdInput } from "./DraftIdInput.ts";

/** Input schema for the `delete_draft` MCP tool. */
export const DeleteDraftInput = Schema.Struct({ draftId: DraftIdInput });
export type DeleteDraftInput = typeof DeleteDraftInput.Type;
