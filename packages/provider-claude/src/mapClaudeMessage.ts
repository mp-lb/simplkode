import type { SDKMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";
import type { ClaudeMappingState } from "./ClaudeMappingState";
import { mapAssistantMessage } from "./mapAssistantMessage";
import { mapResultMessage } from "./mapResultMessage";
import { mapStreamEvent } from "./mapStreamEvent";
import { mapUserMessage } from "./mapUserMessage";

/**
 * Translates one Claude Agent SDK message into Simplcode agent events.
 * Subagent traffic is left out for now; only the main conversation shows.
 */
export const mapClaudeMessage = (
  message: SDKMessage,
  state: ClaudeMappingState,
): AgentEvent[] => {
  if ("parent_tool_use_id" in message && message.parent_tool_use_id) return [];

  switch (message.type) {
    case "system":
      return message.subtype === "init"
        ? [{ type: "session_started", providerSessionId: message.session_id }]
        : [];
    case "stream_event":
      return mapStreamEvent(message, state);
    case "assistant":
      return mapAssistantMessage(message, state);
    case "user":
      return "isReplay" in message && message.isReplay
        ? []
        : mapUserMessage(message);
    case "result":
      return mapResultMessage(message);
    default:
      return [];
  }
};
