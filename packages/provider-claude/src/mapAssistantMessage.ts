import type { SDKAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";
import type { ClaudeMappingState } from "./ClaudeMappingState";

/** Claude sends each content block of an assistant message as its own frame. */
export const mapAssistantMessage = (
  message: SDKAssistantMessage,
  state: ClaudeMappingState,
): AgentEvent[] => {
  const { id, content } = message.message;
  const events: AgentEvent[] = [];

  for (const block of content) {
    if (block.type === "text" && block.text) {
      const previous = state.completedText.get(id);
      const text = previous ? `${previous}\n\n${block.text}` : block.text;
      state.completedText.set(id, text);
      events.push({ type: "message_completed", messageId: id, text });
    }

    if (block.type === "tool_use")
      events.push({
        type: "tool_started",
        toolCallId: block.id,
        name: block.name,
        input: block.input,
      });
  }

  return events;
};
