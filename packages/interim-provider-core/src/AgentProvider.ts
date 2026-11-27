import type { AgentSession } from "./AgentSession";
import type { AgentSessionOptions } from "./AgentSessionOptions";

/** Adapts one agent harness (Claude Code, Codex, …) to Simplcode. */
export type AgentProvider = {
  /** Stable id stored with each session, such as `claude`. */
  id: string;
  /** Name shown to people. */
  label: string;
  startSession: (options: AgentSessionOptions) => AgentSession;
};
