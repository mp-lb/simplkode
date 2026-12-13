import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import { Tool, Toolkit } from "effect/ai";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { SessionDetails } from "./SessionDetails.ts";
import { UpdateSessionInput } from "./UpdateSessionInput.ts";

const dependencies = [McpInvocationContext.McpInvocationContext];

const ReadSessionTool = Tool.make("read_session", {
  description:
    "Read this chat as simplkode shows it: its name, the user's notes, whether it's pinned, its tags and its snooze.",
  parameters: Tool.EmptyParams,
  success: SessionDetails,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies,
})
  .annotate(Tool.Title, "Read this chat")
  .annotate(Tool.Readonly, true)
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false);

const UpdateSessionTool = Tool.make("update_session", {
  description:
    "Change this chat's name, notes, pin, tags or snooze; only the fields you give change. Notes are Markdown: links ([text](url)) are clickable and open with the system's handler, including apps' own schemes such as agent-browser://; bold, italics and code render too. Read first to keep what's there.",
  parameters: UpdateSessionInput,
  success: SessionDetails,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies,
})
  .annotate(Tool.Title, "Update this chat")
  .annotate(Tool.Destructive, true)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false);

export const SessionToolkit = Toolkit.make(ReadSessionTool, UpdateSessionTool);
