// Modified from T3 Code: all agent providers share simplkode's tool guidance.
import { readFileSync } from "node:fs";

/** The name adapters register simplkode's tool server under, and so the prefix of its tools. */
export const ORCHESTRATION_MCP_SERVER_NAME = "simplkode";

// The desktop and CLI inline the Markdown. Development and tests run from source.
declare const __SIMPLKODE_AGENT_CONTEXT__: string;
const context =
  typeof __SIMPLKODE_AGENT_CONTEXT__ === "string"
    ? __SIMPLKODE_AGENT_CONTEXT__
    : readFileSync(new URL("./agent-context.md", import.meta.url), "utf8");

export const ORCHESTRATION_INSTRUCTIONS = `\n\n${context.trim()}\n`;

/** For providers whose system prompt is set per session. */
export function orchestrationSystemPrompt(hasOrchestrationMcp: boolean): string | undefined {
  return hasOrchestrationMcp ? ORCHESTRATION_INSTRUCTIONS : undefined;
}
