import type * as EffectAcpSchema from "@mp-lb/simplcode-effect-acp/compat";
import type * as McpProviderSession from "@mp-lb/simplcode-provider-core/server/mcpSession";
import { ORCHESTRATION_MCP_SERVER_NAME } from "@mp-lb/simplcode-provider-core/server/orchestrationInstructions";
import {
  type AcpToolCallState,
  extractMcpToolCallIdentity,
} from "../runtimeModel.ts";
import { makeToolCallState } from "../runtimeModel/toolCalls.ts";

/** Simplcode's `/mcp` server entry for ACP agents that advertise HTTP MCP support. */
export function acpOrchestrationMcpServers(
  session: McpProviderSession.McpProviderSessionConfig | undefined,
): ReadonlyArray<EffectAcpSchema.McpServer> {
  if (session === undefined) return [];
  return [
    {
      type: "http",
      name: ORCHESTRATION_MCP_SERVER_NAME,
      url: session.endpoint,
      headers: [{ name: "Authorization", value: session.authorizationHeader }],
    },
  ];
}

const isSimplcodeServer = (toolCall: AcpToolCallState | undefined): boolean =>
  toolCall !== undefined &&
  extractMcpToolCallIdentity(toolCall)?.server.toLowerCase() ===
    ORCHESTRATION_MCP_SERVER_NAME;

/** True when a permission request targets Simplcode's own `/mcp` server. */
export function isOrchestrationMcpPermissionRequest(
  request: EffectAcpSchema.RequestPermissionRequest,
  knownTool: AcpToolCallState | undefined,
): boolean {
  if (isSimplcodeServer(knownTool)) return true;
  const fromRequest = makeToolCallState(
    {
      toolCallId: request.toolCall.toolCallId,
      title: request.toolCall.title,
      kind: request.toolCall.kind,
      status: request.toolCall.status,
      rawInput: request.toolCall.rawInput,
      rawOutput: request.toolCall.rawOutput,
      content: request.toolCall.content,
      locations: request.toolCall.locations,
      _meta: request.toolCall._meta,
    },
    { fallbackStatus: "pending" },
  );
  return isSimplcodeServer(fromRequest);
}
