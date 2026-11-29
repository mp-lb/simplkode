import type * as DateTime from "effect/DateTime";
import type { ToolPart } from "@opencode-ai/sdk/v2";
import type { ExecutionNode, TurnItem } from "@mp-lb/simplcode-contracts";
import { openCodeCommandFailed } from "../toolItems.ts";
import { dateTimeFromEpoch, recordString, recordValue } from "./fields.ts";

export function toolStatus(part: ToolPart): {
  readonly node: ExecutionNode["status"];
  readonly item: TurnItem["status"];
} {
  switch (part.state.status) {
    case "pending":
      return { node: "pending", item: "pending" };
    case "running":
      return { node: "running", item: "running" };
    case "completed":
      return openCodeCommandFailed(part.tool, part.state.metadata)
        ? { node: "failed", item: "failed" }
        : { node: "completed", item: "completed" };
    case "error":
      // Stop marks in-flight tools this way; OpenCode's own UI shows them as cancelled.
      return part.state.metadata?.["interrupted"] === true ||
        part.state.error === "Tool execution aborted" ||
        (part.tool === "task" && part.state.error === "Task cancelled")
        ? { node: "interrupted", item: "interrupted" }
        : { node: "failed", item: "failed" };
  }
}

export function toolInput(part: ToolPart): Record<string, unknown> {
  return part.state.input;
}

export function toolOutput(part: ToolPart): string | undefined {
  if (part.state.status === "completed") return part.state.output;
  if (part.state.status === "error") return part.state.error;
  return undefined;
}

export function toolStartedAt(part: ToolPart, now: DateTime.Utc): DateTime.Utc {
  return dateTimeFromEpoch(
    part.state.status === "pending" ? undefined : part.state.time.start,
    now,
  );
}

export function toolCompletedAt(part: ToolPart, now: DateTime.Utc): DateTime.Utc | null {
  return part.state.status === "completed" || part.state.status === "error"
    ? dateTimeFromEpoch(part.state.time.end, now)
    : null;
}

export function toolTitle(part: ToolPart): string | null {
  return part.state.status === "running" || part.state.status === "completed"
    ? (part.state.title ?? null)
    : null;
}

export function toolModel(part: ToolPart): string | null {
  const metadata =
    part.state.status === "running" ||
    part.state.status === "completed" ||
    part.state.status === "error"
      ? part.state.metadata
      : undefined;
  const model = recordValue(metadata, "model");
  const providerId = recordString(model, "providerID", "providerId");
  const modelId = recordString(model, "modelID", "modelId", "id");
  return providerId !== undefined && modelId !== undefined ? `${providerId}/${modelId}` : null;
}

export function taskSessionId(part: ToolPart): string | null {
  const metadata =
    part.state.status === "running" ||
    part.state.status === "completed" ||
    part.state.status === "error"
      ? part.state.metadata
      : undefined;
  return recordString(metadata, "sessionId", "sessionID") ?? null;
}
