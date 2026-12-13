import { OrchestratorMcpClientRequestId } from "@mp-lb/simplkode-contracts";
import * as Schema from "effect/Schema";
import { DraftFields } from "./DraftFields.ts";
import { DraftPrompt } from "./DraftPrompt.ts";

/** Input schema for the `create_draft` MCP tool. */
export const CreateDraftInput = Schema.Struct({
  prompt: DraftPrompt,
  ...DraftFields.fields,
  clientRequestId: Schema.optional(OrchestratorMcpClientRequestId),
});
export type CreateDraftInput = typeof CreateDraftInput.Type;
