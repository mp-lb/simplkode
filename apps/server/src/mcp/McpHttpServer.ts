// Modified from T3 Code: simplkode's tool server at /mcp serves the delegation toolkit (plus
// background_wait and request_secret) and simplkode's own draft, session and lock toolkits, to credentials the provider session manager
// issues each thread. T3's other toolkits, outside clients (OAuth), links, mode limits, webhooks,
// tool search and analytics are left out.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import type * as Types from "effect/Types";
import { McpProtocol, McpServer, type Tool, type Toolkit } from "effect/ai";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";

import packageJson from "../../package.json" with { type: "json" };
import { parseBearerToken } from "../auth/EnvironmentAuth.ts";
import { MCP_HTTP_PATH } from "../httpCors.ts";
import * as ProviderAdapterRegistry from "../engine/providerSessions/ProviderAdapterRegistry.ts";
import * as McpInvocationContext from "./McpInvocationContext.ts";
import * as McpSessionRegistry from "./McpSessionRegistry.ts";
import * as OrchestratorMcpService from "./OrchestratorMcpService.ts";
import * as OrchestratorHandlers from "./toolkits/orchestrator/handlers.ts";
import { OrchestratorToolkit } from "./toolkits/orchestrator/tools.ts";
import { draftHandlers } from "./toolkits/drafts/draftHandlers.ts";
import { DraftToolkit } from "./toolkits/drafts/DraftToolkit.ts";
import { lockHandlers } from "./toolkits/locks/lockHandlers.ts";
import { LockToolkit } from "./toolkits/locks/LockToolkit.ts";
import { sessionHandlers } from "./toolkits/session/sessionHandlers.ts";
import { SessionToolkit } from "./toolkits/session/SessionToolkit.ts";

/** Launched agents cannot open OAuth browsers; only the credential their session carries works. */
const unauthorized = (presentedToken: boolean) =>
  HttpServerResponse.jsonUnsafe(
    {
      error: "invalid_mcp_credential",
      message: "A valid simplkode MCP credential is required.",
    },
    {
      status: 401,
      headers: {
        "cache-control": "no-store",
        "www-authenticate": presentedToken ? 'Bearer error="invalid_token"' : "Bearer",
      },
    },
  );

type AuthenticatedHttpEffect = Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  Types.unhandled,
  McpInvocationContext.McpInvocationContext
>;

type McpAuthMiddleware = (
  httpEffect: AuthenticatedHttpEffect,
) => Effect.Effect<
  HttpServerResponse.HttpServerResponse,
  Types.unhandled,
  HttpServerRequest.HttpServerRequest
>;

const normalizeMcpHttpResponse = (
  response: HttpServerResponse.HttpServerResponse,
): HttpServerResponse.HttpServerResponse => {
  const bodyIsEmpty =
    response.body._tag === "Empty" ||
    (response.body._tag === "Uint8Array" && response.body.contentLength === 0) ||
    (response.body._tag === "Raw" && response.body.contentLength === 0);
  return response.status === 200 && bodyIsEmpty
    ? HttpServerResponse.setStatus(response, 202)
    : response;
};

// The first protocol is the fallback for clients that offer an unknown version.
const mcpProtocols = [McpProtocol.v2025_06_18, McpProtocol.v2026_07_28] as const;

/**
 * Effect answers 400 to a notification a sessionless protocol does not define, because it requires
 * `_meta` before it checks the method. The Go MCP SDK still sends `notifications/roots/list_changed`
 * there and closes its connection on that 400. Remove once Effect ignores undefined notifications.
 */
const isUndefinedNotification = Effect.fnUntraced(function* (
  request: HttpServerRequest.HttpServerRequest,
) {
  const method = request.headers["mcp-method"];
  const protocol = mcpProtocols.find(
    (candidate) => candidate.protocolVersion === request.headers["mcp-protocol-version"],
  );
  if (
    request.method !== "POST" ||
    protocol?.runtime._tag !== "Stateless" ||
    !method?.startsWith("notifications/") ||
    protocol.clientRpcs.requests.has(method)
  ) {
    return false;
  }
  const message = yield* Effect.orElseSucceed(request.json, () => undefined);
  return (
    Predicate.isReadonlyObject(message) &&
    message.jsonrpc === "2.0" &&
    message.method === method &&
    !Predicate.hasProperty(message, "id")
  );
});

const makeMcpAuthMiddleware = Effect.gen(function* () {
  const registry = yield* McpSessionRegistry.McpSessionRegistry;
  // Untraced: a span here would wrap the tool call; the HTTP server span already covers it.
  return Effect.fnUntraced(function* (httpEffect) {
    const request = yield* HttpServerRequest.HttpServerRequest;
    // The transport allows no browser Origin; refuse it before credentials, as the MCP spec requires.
    if (request.headers.origin !== undefined) return HttpServerResponse.empty({ status: 403 });
    const token = parseBearerToken(request) ?? "";
    const invocation = yield* registry.resolve(token);
    if (invocation === undefined) {
      yield* Effect.logWarning("rejected MCP request with an unusable credential");
      return unauthorized(token.length > 0);
    }
    if (yield* isUndefinedNotification(request)) return HttpServerResponse.empty({ status: 202 });
    return yield* httpEffect.pipe(
      Effect.provideService(McpInvocationContext.McpInvocationContext, invocation),
      Effect.map(normalizeMcpHttpResponse),
    );
  }) satisfies McpAuthMiddleware;
}).pipe(Effect.withSpan("McpHttpServer.makeAuthMiddleware"));

const layerMcpAuthMiddleware = HttpRouter.middleware<{
  provides: McpInvocationContext.McpInvocationContext;
}>()(makeMcpAuthMiddleware).layer;

const provideRegistrationServices = <Services>() =>
  McpServer.middleware<{ provides: Services }>()(
    Effect.map(
      Effect.context<Services>(),
      (services) => (effect) =>
        Effect.updateContext(effect, (request: Context.Context<never>) =>
          Context.merge(services, request),
        ),
    ),
  );

// Check the same per-thread grant for discovery and invocation.
const backgroundWaitVisibility = McpServer.visibility(({ target }) =>
  target === "background_wait"
    ? Effect.map(McpInvocationContext.McpInvocationContext, (scope) =>
        scope.capabilities.has("background_wait"),
      )
    : Effect.succeed(true),
);

/**
 * Tools declare their handler services as request-level dependencies. Those
 * built with the server are provided here; `McpInvocationContext` is left to
 * the transport, whose auth middleware resolves it per request.
 */
const toolkitRegistration = <Tools extends Record<string, Tool.Any>, EX, RX>(
  toolkit: Toolkit.Toolkit<Tools>,
  handlers: Layer.Layer<Tool.HandlersFor<Tools>, EX, RX>,
) =>
  Layer.effectDiscard(McpServer.registerToolkit(toolkit)).pipe(
    Layer.provide(
      provideRegistrationServices<
        Exclude<Tool.Requirements<Tools[keyof Tools]>, McpInvocationContext.McpInvocationContext>
      >().combine(backgroundWaitVisibility).layer,
    ),
    Layer.provide(McpServer.McpServer.layer),
    Layer.provide(handlers),
  );

const layerOrchestratorToolkit = toolkitRegistration(
  OrchestratorToolkit,
  OrchestratorHandlers.layer,
).pipe(
  Layer.provide(
    OrchestratorMcpService.layer.pipe(
      Layer.provide(ProviderAdapterRegistry.layerFromProviderInstanceRegistry),
    ),
  ),
);

const layerDraftToolkit = toolkitRegistration(DraftToolkit, draftHandlers);

const layerSessionToolkit = toolkitRegistration(SessionToolkit, sessionHandlers);

const layerLockToolkit = toolkitRegistration(LockToolkit, lockHandlers);

export const layer = McpServer.layerHttp({
  name: "simplkode",
  version: packageJson.version,
  path: MCP_HTTP_PATH,
  protocols: mcpProtocols,
  allowSessionTermination: true,
  registrations: Layer.mergeAll(
    layerOrchestratorToolkit,
    layerDraftToolkit,
    layerSessionToolkit,
    layerLockToolkit,
  ),
}).pipe(Layer.provide(layerMcpAuthMiddleware));
