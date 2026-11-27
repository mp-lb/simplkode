import type { query } from "@anthropic-ai/claude-agent-sdk";

export type ClaudeProviderOptions = {
  /** Use this `claude` binary instead of the one bundled with the SDK. */
  executablePath?: string;
  /** Replaces the SDK's query function, for tests. */
  query?: typeof query;
};
