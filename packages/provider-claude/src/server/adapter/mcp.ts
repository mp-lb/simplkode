import type * as McpProviderSession from "@mp-lb/simplkode-provider-core/server/mcpSession";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { Options as ClaudeQueryOptions } from "@anthropic-ai/claude-agent-sdk";
import {
  ORCHESTRATION_MCP_SERVER_NAME,
} from "@mp-lb/simplkode-provider-core/server/orchestrationInstructions";
import { type ClaudeRuntimeQueryPolicy, claudeRuntimeQueryPolicyKey } from "./runtimePolicy.ts";

// Claude Code defers MCP tools behind ToolSearch, so the agent only finds them when told how.
export const CLAUDE_ORCHESTRATION_TOOL_SEARCH_INSTRUCTIONS = `
simplkode tools are deferred: load one with ToolSearch (\`select:mcp__${ORCHESTRATION_MCP_SERVER_NAME}__delegate_task\`) before you call it.
`;

const CLAUDE_ORCHESTRATION_MCP_TOOL_WILDCARD = `mcp__${ORCHESTRATION_MCP_SERVER_NAME}__*`;

// Keep in sync with the tool server's Tool.Readonly annotations.
const CLAUDE_READ_ONLY_ORCHESTRATION_MCP_ALLOWED_TOOLS: ReadonlyArray<string> = [
  `mcp__${ORCHESTRATION_MCP_SERVER_NAME}__background_wait`,
  `mcp__${ORCHESTRATION_MCP_SERVER_NAME}__read_session`,
];

// request_secret can wait an hour, and task_cancel and a wait-mode delegate_task can take longer
// than Claude's default 60 s timeout.
const CLAUDE_ORCHESTRATION_MCP_TOOL_TIMEOUT_MS = 65 * 60 * 1_000;

// allowedTools pre-approves calls; tools controls availability. Pre-approve simplkode's tools for
// headless modes, limited to annotated read-only tools in read-only sandboxes.
export function claudeMcpQueryOverrides(input: {
  readonly mcpSession: McpProviderSession.McpProviderSessionConfig | undefined;
  readonly readOnlySandbox: boolean;
  readonly allowedTools?: ReadonlyArray<string>;
}): {
  readonly allowedTools?: ReadonlyArray<string>;
  readonly mcpServers?: ClaudeQueryOptions["mcpServers"];
} {
  const session = input.mcpSession;
  if (session === undefined) {
    return input.allowedTools === undefined ? {} : { allowedTools: input.allowedTools };
  }
  const mcpAllowedTools = input.readOnlySandbox
    ? CLAUDE_READ_ONLY_ORCHESTRATION_MCP_ALLOWED_TOOLS
    : [CLAUDE_ORCHESTRATION_MCP_TOOL_WILDCARD];
  return {
    allowedTools: Array.from(new Set([...(input.allowedTools ?? []), ...mcpAllowedTools])),
    mcpServers: {
      [ORCHESTRATION_MCP_SERVER_NAME]: {
        type: "http",
        url: session.endpoint,
        headers: {
          Authorization: session.authorizationHeader,
        },
        timeout: CLAUDE_ORCHESTRATION_MCP_TOOL_TIMEOUT_MS,
      },
    },
  };
}

// Live-query reuse must include MCP pre-approvals, which can differ for the same policy key.
export function claudeEffectiveQueryPolicyKey(
  queryPolicy: ClaudeRuntimeQueryPolicy,
  mcpOverrides: {
    readonly allowedTools?: ReadonlyArray<string>;
    readonly mcpServers?: ClaudeQueryOptions["mcpServers"];
  },
  // Folders are fixed when a query starts, so a changed list needs a new one.
  workspace?: ProviderAdapter.ProviderAdapterRuntimePolicy["workspace"],
): string {
  return JSON.stringify({
    workspace,
    runtimePolicy: claudeRuntimeQueryPolicyKey({
      ...queryPolicy,
      ...(mcpOverrides.allowedTools === undefined
        ? {}
        : { allowedTools: mcpOverrides.allowedTools }),
    }),
    mcpServers: mcpOverrides.mcpServers,
  });
}
