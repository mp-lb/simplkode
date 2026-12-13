import { OrchestratorMcpFailure } from "@mp-lb/simplkode-contracts";
import { Tool, Toolkit } from "effect/ai";
import * as McpInvocationContext from "../../McpInvocationContext.ts";
import { LockInput } from "./LockInput.ts";
import { LockResult } from "./LockResult.ts";

const LockTool = Tool.make("lock", {
  description:
    "Locks keep other agents off something while you change it, such as fleet changes or a shared environment. Request a lock before you start and release it when you're done. If another chat holds it you join its queue: end your turn then, and simplkode wakes you when the lock is yours. Don't poll. Asking for a lock that doesn't exist fails, so list them first; create one only when none fits.",
  parameters: LockInput,
  success: LockResult,
  failure: OrchestratorMcpFailure,
  failureMode: "return",
  dependencies: [McpInvocationContext.McpInvocationContext],
})
  .annotate(Tool.Title, "Lock")
  .annotate(Tool.Destructive, false)
  .annotate(Tool.Idempotent, true)
  .annotate(Tool.OpenWorld, false);

export const LockToolkit = Toolkit.make(LockTool);
