import type { SDKResultMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";

export const mapResultMessage = (message: SDKResultMessage): AgentEvent[] => {
  if (message.subtype === "success" && !message.is_error)
    return [{ type: "turn_completed" }];

  const detail =
    message.subtype === "success"
      ? message.result
      : message.errors.join("\n") || message.subtype;

  return [{ type: "turn_failed", message: detail || "Claude Code failed." }];
};
