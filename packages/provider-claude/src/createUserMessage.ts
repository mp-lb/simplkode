import type { SDKUserMessage } from "@anthropic-ai/claude-agent-sdk";

export const createUserMessage = (text: string): SDKUserMessage => ({
  type: "user",
  message: { role: "user", content: text },
  parent_tool_use_id: null,
});
