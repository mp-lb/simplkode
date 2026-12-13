import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import { Tool, Toolkit } from "effect/ai";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { CreateDraftInput } from "./CreateDraftInput.ts";
import { DeleteDraftInput } from "./DeleteDraftInput.ts";
import { DeleteDraftResult } from "./DeleteDraftResult.ts";
import { DraftResult } from "./DraftResult.ts";
import { UpdateDraftInput } from "./UpdateDraftInput.ts";

const CreateDraftTool = Tool.make("create_draft", {
  description:
    "Create a draft for a new chat in simplkode's Drafts section for the user to review and launch later. Nothing runs until the user launches it. Send only `prompt`. Everything else (title, repos, tags, model, access and the rest) is set automatically when the draft is prepared. Fill in another field only if the user told you to. Returns its `draftId` and short `ref` (shown on the draft in the app): to improve or replace a draft you created, change it with `update_draft` or remove it with `delete_draft` rather than creating another.",
  parameters: CreateDraftInput,
  success: DraftResult,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies: [McpInvocationContext.McpInvocationContext],
})
  .annotate(Tool.Title, "Create a draft chat")
  .annotate(Tool.Destructive, false)
  .annotate(Tool.OpenWorld, false)
  // Claude Code defers MCP tools behind ToolSearch; load eagerly so agents know they can draft tasks.
  .annotate(Tool.Meta, { "anthropic/alwaysLoad": true });

const UpdateDraftTool = Tool.make("update_draft", {
  description:
    "Change a draft this chat created with `create_draft`, by its `draftId` or `ref`. Only the fields given change; the change shows in the app at once. Drafts the user or other chats made can't be changed.",
  parameters: UpdateDraftInput,
  success: DraftResult,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies: [McpInvocationContext.McpInvocationContext],
})
  .annotate(Tool.Title, "Update a draft chat")
  .annotate(Tool.Destructive, false)
  .annotate(Tool.OpenWorld, false);

const DeleteDraftTool = Tool.make("delete_draft", {
  description:
    "Delete a draft this chat created with `create_draft`, by its `draftId` or `ref`, such as one replaced by a better draft. Drafts the user or other chats made can't be deleted.",
  parameters: DeleteDraftInput,
  success: DeleteDraftResult,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies: [McpInvocationContext.McpInvocationContext],
})
  .annotate(Tool.Title, "Delete a draft chat")
  .annotate(Tool.Destructive, true)
  .annotate(Tool.OpenWorld, false);

export const DraftToolkit = Toolkit.make(
  CreateDraftTool,
  UpdateDraftTool,
  DeleteDraftTool,
);
