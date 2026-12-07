import {
  EnvironmentId,
  ProviderInstanceId,
  ThreadId,
} from "@mp-lb/simplkode-contracts";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import { describe, expect, it } from "vitest";
import { makeToolCallState } from "../runtimeModel/toolCalls.ts";
import {
  acpOrchestrationMcpServers,
  isOrchestrationMcpPermissionRequest,
} from "./mcp.ts";

describe("acpOrchestrationMcpServers", () => {
  it("returns an empty list when no MCP session is registered", () => {
    expect(acpOrchestrationMcpServers(undefined)).toEqual([]);
  });

  it("builds an HTTP MCP server entry for simplkode's tool server", () => {
    expect(
      acpOrchestrationMcpServers({
        environmentId: EnvironmentId.make("env-1"),
        threadId: ThreadId.make("thread-1"),
        providerSessionId: "provider-session-1",
        providerInstanceId: ProviderInstanceId.make("antigravity"),
        endpoint: "http://127.0.0.1:43126/mcp",
        authorizationHeader: "Bearer secret-token",
        capabilities: new Set(["orchestration"]),
      }),
    ).toEqual([
      {
        type: "http",
        name: "simplkode",
        url: "http://127.0.0.1:43126/mcp",
        headers: [{ name: "Authorization", value: "Bearer secret-token" }],
      },
    ]);
  });
});

describe("isOrchestrationMcpPermissionRequest", () => {
  const permissionRequest = (
    toolCall: EffectAcpSchema.RequestPermissionRequest["toolCall"],
  ): EffectAcpSchema.RequestPermissionRequest => ({
    sessionId: "session-1",
    toolCall,
    options: [{ optionId: "allow-once", name: "Allow", kind: "allow_once" }],
  });

  it("matches Antigravity's proxied MCP tool calls for simplkode", () => {
    const request = permissionRequest({
      toolCallId: "call-1",
      title: "MCP Tool create_draft",
      kind: "execute",
      rawInput: {
        ServerName: "simplkode",
        ToolName: "create_draft",
        Arguments: { prompt: "Write tests" },
      },
    });
    expect(isOrchestrationMcpPermissionRequest(request, undefined)).toBe(true);
  });

  it("matches direct MCP metadata and tracked calls for simplkode", () => {
    const tracked = makeToolCallState({
      toolCallId: "call-2",
      title: "mcp__simplkode__create_draft",
      kind: "other",
    });
    const request = permissionRequest({ toolCallId: "call-2" });
    expect(isOrchestrationMcpPermissionRequest(request, tracked)).toBe(true);
  });

  it("does not match other MCP servers or ordinary shell commands", () => {
    const otherServer = permissionRequest({
      toolCallId: "call-3",
      title: "MCP Tool search",
      kind: "execute",
      rawInput: {
        ServerName: "github",
        ToolName: "search_issues",
        Arguments: {},
      },
    });
    const shellCommand = permissionRequest({
      toolCallId: "call-4",
      title: "Run git status",
      kind: "execute",
      rawInput: { CommandLine: "git status" },
    });
    expect(isOrchestrationMcpPermissionRequest(otherServer, undefined)).toBe(
      false,
    );
    expect(isOrchestrationMcpPermissionRequest(shellCommand, undefined)).toBe(
      false,
    );
  });
});
