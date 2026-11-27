import type { AgentProvider } from "@mp-lb/simplcode-interim-provider-core";
import type { ClaudeProviderOptions } from "./ClaudeProviderOptions";
import { startClaudeSession } from "./startClaudeSession";

/** Claude Code, through the Claude Agent SDK. */
export const createClaudeProvider = (
  options: ClaudeProviderOptions = {},
): AgentProvider => ({
  id: "claude",
  label: "Claude",
  startSession: (sessionOptions) => startClaudeSession(sessionOptions, options),
});
