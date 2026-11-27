import type { SDKPartialAssistantMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";
import type { ClaudeMappingState } from "./ClaudeMappingState";

export const mapStreamEvent = (
  message: SDKPartialAssistantMessage,
  state: ClaudeMappingState,
): AgentEvent[] => {
  const { event } = message;

  if (event.type === "message_start") {
    state.streamingMessageId = event.message.id;
    return [];
  }

  if (
    event.type === "content_block_delta" &&
    event.delta.type === "text_delta" &&
    state.streamingMessageId
  )
    return [
      {
        type: "text_delta",
        messageId: state.streamingMessageId,
        text: event.delta.text,
      },
    ];
  return [];
};
