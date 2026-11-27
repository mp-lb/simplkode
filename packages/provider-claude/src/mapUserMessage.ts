import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";
import type { AgentEvent } from "@mp-lb/simplcode-interim-provider-core";
import { stringifyToolResult } from "./stringifyToolResult";

/** User frames from Claude carry tool results; echoed prompts are ignored. */
export const mapUserMessage = (message: SDKUserMessage): AgentEvent[] => {
  const { content } = message.message;
  if (typeof content === "string") return [];

  return content.flatMap((block): AgentEvent[] =>
    block.type === "tool_result"
      ? [
          {
            type: "tool_completed",
            toolCallId: block.tool_use_id,
            output: stringifyToolResult(block.content),
            isError: block.is_error === true,
          },
        ]
      : [],
  );
};
