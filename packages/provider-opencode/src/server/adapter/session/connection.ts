import * as Effect from "effect/Effect";
import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import { ProviderSetupError, settingsSecretLiteral } from "@mp-lb/simplkode-contracts";
import { brokenVersionDetail } from "@mp-lb/simplkode-provider-core/server/compatibility";
import {
  ORCHESTRATION_MCP_SERVER_NAME,
  orchestrationSystemPrompt as makeOrchestrationSystemPrompt,
} from "@mp-lb/simplkode-provider-core/server/orchestrationInstructions";
import { OPENCODE_PROVIDER } from "../constants.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";

/**
 * The session's connection: the OpenCode server it runs on, its SDK client and the simplkode
 * MCP server.
 */
export const makeOpenCodeSessionConnection = Effect.fnUntraced(function* (
  ctx: OpenCodeSessionInput,
) {
  const { host, input, mcpSessions, options, runtime } = ctx;
  const scope = yield* Effect.scope;
  const cwd = input.runtimePolicy.cwd ?? host.paths.cwd;
  const connection = yield* runtime.connectToOpenCodeServer({
    binaryPath: options.settings.binaryPath,
    directory: cwd,
    serverUrl: options.settings.serverUrl,
    ...(settingsSecretLiteral(options.settings.serverPassword)
      ? { serverPassword: settingsSecretLiteral(options.settings.serverPassword) }
      : {}),
    environment: options.environment,
  });
  const broken = brokenVersionDetail({
    name: "OpenCode",
    version: connection.version,
    advisory: yield* host.compatibility(OPENCODE_PROVIDER, connection.version),
  });
  if (broken !== undefined) {
    return yield* new ProviderSetupError({
      instanceId: options.instanceId,
      operation: "runtime",
      detail: broken,
    });
  }
  const client = runtime.createOpenCodeSdkClient({
    baseUrl: connection.url,
    directory: cwd,
    ...(connection.serverPassword !== undefined
      ? { serverPassword: connection.serverPassword }
      : {}),
  });

  const mcpSession = yield* mcpSessions.read(input.threadId);
  // An external server may not reach simplkode's MCP endpoint.
  const hasOrchestrationMcp = mcpSession !== undefined && !connection.external;
  const orchestrationSystemPrompt = makeOrchestrationSystemPrompt(hasOrchestrationMcp);
  if (hasOrchestrationMcp) {
    yield* OpenCodeRuntime.runOpenCodeSdk("mcp.add", () =>
      client.mcp.add({
        name: ORCHESTRATION_MCP_SERVER_NAME,
        config: {
          type: "remote",
          url: mcpSession.endpoint,
          headers: { Authorization: mcpSession.authorizationHeader },
          oauth: false,
        },
      }),
    );
  }
  return {
    scope,
    cwd,
    connection,
    broken,
    client,
    mcpSession,
    hasOrchestrationMcp,
    orchestrationSystemPrompt,
  };
});

export type OpenCodeSessionConnection = Effect.Success<ReturnType<typeof makeOpenCodeSessionConnection>>;
