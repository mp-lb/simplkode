import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import { Tool, Toolkit } from "effect/ai";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { CreateDraftInput } from "./CreateDraftInput.ts";
import { CreateDraftResult } from "./CreateDraftResult.ts";

const CreateDraftTool = Tool.make("create_draft", {
  description:
    "Create a draft for a new chat in simplkode's Drafts section for the user to review and launch later. Nothing runs until the user launches it. Send only `prompt`. Everything else (title, repos, tags, model, access and the rest) is set automatically when the draft is prepared. Fill in another field only if the user told you to.",
  parameters: CreateDraftInput,
  success: CreateDraftResult,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies: [McpInvocationContext.McpInvocationContext],
})
  .annotate(Tool.Title, "Create a draft chat")
  .annotate(Tool.Destructive, false)
  .annotate(Tool.OpenWorld, false)
  // Claude Code defers MCP tools behind ToolSearch; load eagerly so agents know they can draft tasks.
  .annotate(Tool.Meta, { "anthropic/alwaysLoad": true });

export const DraftToolkit = Toolkit.make(CreateDraftTool);
