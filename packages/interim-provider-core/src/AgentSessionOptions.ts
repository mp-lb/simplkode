import type { AgentEvent } from "./AgentEvent";

export type AgentSessionOptions = {
  /** The working directory the agent runs in. */
  cwd: string;
  /** Resume this provider conversation instead of starting a new one. */
  resume?: string;
  /** Receives every event for the life of the session. */
  onEvent: (event: AgentEvent) => void;
};
