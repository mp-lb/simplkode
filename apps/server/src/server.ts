// Modified from T3 Code: simplkode's server composes only what its sessions
// need. Startup workers, routes and services of features it doesn't port
// (cloud and relay, pull requests, issues, previews, terminals, devices,
// telemetry, speech, self-update) are left out or stubbed. The MCP server
// serves only the delegation tools.
import * as ProviderEventLoggers from "@mp-lb/simplkode-provider-core/server/ProviderEventLoggers";
import * as McpProviderSessions from "@mp-lb/simplkode-provider-core/server/McpProviderSessions";
import * as AssetSigner from "./assets/AssetSigner.ts";
// Effect wraps this raw Node HTTP server after its startup and write-error guards attach.
// @effect-diagnostics nodeBuiltinImport:off
import * as NodeHttp from "node:http";

import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { EnvironmentHttpApi } from "@mp-lb/simplkode-contracts";
import * as FeatureFlags from "@mp-lb/simplkode-shared/FeatureFlags";
import * as HostProcess from "@mp-lb/simplkode-shared/HostProcess";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import { FetchHttpClient, HttpRouter, HttpServer } from "effect/http";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";

import * as BackgroundPolicy from "./background/BackgroundPolicy.ts";
import * as HostPowerMonitor from "./background/HostPowerMonitor.ts";
import * as ServerConfig from "./config.ts";
import { withRootRequestSpans } from "./http.ts";
import * as ServerHttp from "./http.ts";
import {
  guardHttpResponseWriteErrors,
  keepIdleConnections,
  rejectRequestsUntilServing,
} from "./httpResponseErrorGuard.ts";
import { fixPath } from "./os-jank.ts";
import { sessionsRoute } from "./sessions/sessionsRoute.ts";
import { appRoute } from "./app/appRoute.ts";
import * as FleetLayer from "./fleet/layer.ts";
import { fleetRoute } from "./fleet/fleetRoute.ts";
import * as LocksService from "./app/locks/LocksService.ts";
import * as AppStores from "./app/AppStores.ts";
import * as TokenUsageService from "./sessions/usage/TokenUsageService.ts";
import * as McpHttpServer from "./mcp/McpHttpServer.ts";
import * as McpSessionRegistry from "./mcp/McpSessionRegistry.ts";
import * as TextGeneration from "./textGeneration/TextGeneration.ts";
import { agentMemoryLayer } from "./process/agentMemory.ts";
import * as AgentScopeLive from "./process/agentScope.ts";
import * as ProcessLauncher from "./process/ProcessLauncher.ts";
import * as SpawnWorker from "@mp-lb/simplkode-provider-core/server/SpawnWorker";
import * as SqlitePersistence from "./persistence/Sqlite.ts";
import * as ServerLifecycleEvents from "./serverLifecycleEvents.ts";
import * as ModelManifest from "./provider/ModelManifest.ts";
import * as ResetCreditCoordinator from "@mp-lb/simplkode-provider-core/server/resetCreditCoordinator";
import * as EventNdjsonLogger from "./provider/EventNdjsonLogger.ts";
import * as ProviderLatestVersions from "@mp-lb/simplkode-provider-core/server/ProviderLatestVersions";
import {
  OpenCodeRuntime,
  OpenCodeServerLedger,
} from "@mp-lb/simplkode-provider-opencode/server";
import * as DocumentText from "./provider/DocumentText.ts";
import * as SecretResolver from "./secrets/SecretResolver.ts";
import * as ProviderInstanceRegistryHydration from "./provider/ProviderInstanceRegistryHydration.ts";
import * as ProcessRunner from "@mp-lb/simplkode-provider-core/server/processRunner";
import * as ServerRuntimeStartup from "./serverRuntimeStartup.ts";
import * as ServerOwnership from "./serverOwnership.ts";
import * as ServerSettings from "./serverSettings.ts";
import * as ProviderHostLive from "./provider/ProviderHostLive.ts";
import { AntigravityInstallation } from "@mp-lb/simplkode-provider-antigravity/server";
import * as ProviderInstallationGate from "@mp-lb/simplkode-provider-core/server/ProviderInstallationGate";
import * as ProviderRegistry from "./provider/ProviderRegistry.ts";
import * as ServerEnvironment from "./environment/ServerEnvironment.ts";
import * as AuthHttp from "./auth/http.ts";
import * as ServerSecretStore from "./auth/ServerSecretStore.ts";
import * as SecretRequests from "./secrets/SecretRequests.ts";
import * as EnvironmentAuth from "./auth/EnvironmentAuth.ts";
import * as RuntimeLayer from "./engine/runtimeLayer.ts";
import * as ThreadViewers from "./engine/threads/ThreadViewers.ts";
import { makePersistedServerRuntimeState } from "./serverRuntimeState.ts";
import * as NetService from "@mp-lb/simplkode-shared/Net";
import * as ServerActivation from "./serverActivation.ts";

// Escaped MCP handoff provenance can exceed find-my-way's 100-character segment default.
const HTTP_ROUTER_CONFIG = {
  maxParamLength: 512,
} as const;

// Skip Effect's default 20 s grace; WebSocket scope finalizers already close connections gracefully.
const HTTP_PREEMPTIVE_SHUTDOWN_GRACE_MS = 0;
// simplkode: observability isn't ported.
const layerApplicationObservability = Layer.empty;

// Share rotation state so driver loggers cannot race.
const layerProviderEventLoggers = Layer.effect(
  ProviderEventLoggers.ProviderEventLoggers,
  Effect.gen(function* () {
    const { providerEventLogPath } = yield* ServerConfig.ServerConfig;
    // simplkode: resource attribution isn't ported.
    const store = yield* EventNdjsonLogger.makeEventNdjsonLogStore(providerEventLogPath, {}).pipe(
      Effect.catch((error) =>
        Effect.logWarning(error.message, { error }).pipe(
          Effect.annotateLogs({ scope: "provider-observability" }),
          Effect.as(undefined),
        ),
      ),
    );
    if (!store) return ProviderEventLoggers.NoOpProviderEventLoggers;
    yield* Effect.addFinalizer(() => store.close());
    return { native: store.logger("native"), canonical: store.logger("canonical") };
  }),
);


const layerServerSettings = ServerSettings.layer.pipe(
  Layer.provide(ServerSecretStore.layer),
  Layer.provideMerge(SqlitePersistence.layerConfig),
);

const layerBackground = BackgroundPolicy.layer.pipe(
  Layer.provide(HostPowerMonitor.layer),
  Layer.provideMerge(layerServerSettings),
);

// NodeServices and NodeHttpServer each output Node's own spawner, so each is followed by this one.
const layerSpawner = SpawnWorker.layerServer.pipe(Layer.provide(NodeServices.layer));

const layerHttpServer = Layer.unwrap(
  Effect.gen(function* () {
    const config = yield* ServerConfig.ServerConfig;
    return NodeHttpServer.layer(
      () =>
        rejectRequestsUntilServing(
          keepIdleConnections(guardHttpResponseWriteErrors(NodeHttp.createServer())),
        ),
      {
        host: ServerConfig.LISTEN_HOST,
        port: config.port,
        gracefulShutdownTimeout: HTTP_PREEMPTIVE_SHUTDOWN_GRACE_MS,
        // Context takeover stays enabled (ws default) so the compression
        // window is shared across frames — that also makes small frames cheap
        // to compress, so no size threshold is set (ws only honors
        // `threshold` when context takeover is disabled).
        websocket: { perMessageDeflate: true },
      },
    ).pipe(Layer.merge(layerSpawner));
  }),
).pipe(
  // NodeHttpServer.layer also outputs NodeServices, whose spawner would shadow the wrapped one.
  (layer) => ProcessLauncher.layerServer.pipe(Layer.provideMerge(layer)),
);

const layerPlatformServices = DocumentText.layer.pipe(
  Layer.provideMerge(ProcessLauncher.layerServer),
  Layer.provideMerge(Layer.mergeAll(NodeServices.layer, NodeCrypto.layer, layerSpawner)),
);

const layerPersistence = Layer.empty.pipe(Layer.provideMerge(SqlitePersistence.layerConfig));

const layerServerEnvironment = ServerEnvironment.layer.pipe(Layer.provide(ServerSecretStore.layer));

const layerAuth = EnvironmentAuth.layer.pipe(
  Layer.provideMerge(layerPersistence),
  Layer.provide(layerServerEnvironment),
  Layer.provide(ServerSecretStore.layer),
);

const layerOrchestrationApplication = RuntimeLayer.layerProduction;

const layerRuntimeCoreDependenciesBase = layerOrchestrationApplication.pipe(
  Layer.provideMerge(RuntimeLayer.layerEventInfrastructure),
  Layer.provideMerge(SecretResolver.layer),
  Layer.provideMerge(layerServerSettings),
  Layer.provideMerge(TextGeneration.layer),
  Layer.provideMerge(layerPersistence),
  Layer.provideMerge(ProviderRegistry.layer),
  Layer.provideMerge(
    ProviderInstanceRegistryHydration.layer.pipe(Layer.provide(SqlitePersistence.layerConfig)),
  ),
  // One gate for the server, below hydration so the Claude adapter sees it: layers memoize by
  // reference, so the runtime layer shares it.
  Layer.provideMerge(ProviderInstallationGate.layer),
  // simplkode: Antigravity's installation is restored with its driver.
  Layer.provideMerge(
    AntigravityInstallation.layer.pipe(
      Layer.provide(ProviderHostLive.layer),
      Layer.provide(layerServerSettings),
    ),
  ),
);

const layerRuntimeCoreDependencies = layerRuntimeCoreDependenciesBase.pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      layerProviderEventLoggers,
      ModelManifest.layerModelCatalog.pipe(Layer.provideMerge(ModelManifest.layer)),
      ResetCreditCoordinator.layer,
      ProviderLatestVersions.layer,
      McpProviderSessions.layer,
    ),
  ),
  // simplkode: OpenCode's runtime is restored with its driver.
  Layer.provideMerge(
    OpenCodeRuntime.layer.pipe(
      Layer.provide(
        Layer.unwrap(
          Effect.gen(function* () {
            const config = yield* ServerConfig.ServerConfig;
            return OpenCodeServerLedger.layer({ stateDir: config.stateDir });
          }),
        ),
      ),
    ),
  ),
  Layer.provideMerge(layerServerEnvironment),
  Layer.provideMerge(layerAuth),
  Layer.provideMerge(
    AssetSigner.layer,
  ),
  Layer.provideMerge(ServerSecretStore.layer),
);

const layerRuntimeDependencies = SecretRequests.layer.pipe(
  // One service for the cards agents ask with (mcp/) and the answers users give (sessions/).
  Layer.provideMerge(
    layerRuntimeCoreDependencies.pipe(
      Layer.provideMerge(layerBackground),
      // The same layer the event sink uses; memoized, subscriptions and batch ranking share it.
      Layer.provideMerge(ThreadViewers.layer),
      Layer.provideMerge(ServerLifecycleEvents.layer),
      Layer.provide(NetService.layer),
    ),
  ),
);

const layerCommandReadiness = HttpRouter.middleware(
  (httpEffect) =>
    Effect.flatMap(ServerRuntimeStartup.ServerRuntimeStartup, (startup) =>
      startup.awaitCommandReady.pipe(Effect.orDie, Effect.andThen(httpEffect)),
    ),
  { global: true },
);

const layerMakeRoutes = Layer.mergeAll(
  Layer.mergeAll(
    HttpApiBuilder.layer(EnvironmentHttpApi).pipe(
      Layer.provide(AuthHttp.layer),
      Layer.provide(ServerHttp.layerServerEnvironmentHttpApi),
      Layer.provide(AuthHttp.layerAuthenticatedAuth),
      Layer.provide(ServerHttp.layerApiBodyLimit),
    ),
    ServerHttp.layerAssetRoute,
    ServerHttp.layerAttachmentUploadRoute,
    // simplkode: clients use only the sessions interface (src/sessions), which
    // calls the engine's services directly; T3's own socket (ws.ts) isn't ported.
    sessionsRoute,
    // The desktop app's own calls (snoozes and the like), beside the sessions interface.
    appRoute,
    // The window's sockets to other computers in the fleet, through this one.
    fleetRoute,
    // The tools agents call (see mcp/), authenticated by each thread's credential.
    McpHttpServer.layer,
  ),
).pipe(
  // One live set of app stores for /app and /mcp (so agent-created drafts show up live).
  Layer.provide(AppStores.layer),
  // One live set of locks for /app and /mcp, which wakes agents as locks are handed over.
  Layer.provide(LocksService.layer),
  // This computer in the fleet, for /app (its state, signing in) and /fleet.
  Layer.provide(FleetLayer.layer),
  // The token usage ledger, recording turns for as long as the server runs.
  Layer.provide(TokenUsageService.layer),
  Layer.provide(layerServerSettings),
  Layer.provide(layerCommandReadiness),
  Layer.provide(ServerHttp.layerBrowserApiCors),
  Layer.provide(ServerHttp.layerHttpCompression),
);

const layerMakeServer = Layer.unwrap(
  Effect.gen(function* () {
    const config = yield* ServerConfig.ServerConfig;
    // Before anything opens the database: one server per server home.
    const ownership = yield* ServerOwnership.acquireServerOwnership(config.serverRuntimeStatePath);
    const activation = yield* Deferred.make<void>();
    const awaitActivation = Deferred.await(activation);
    const layerActivation = Layer.succeed(ServerActivation.ServerActivation, awaitActivation);
    const runtimeStateParked = yield* Deferred.make<void>();
    const routesReady = yield* Deferred.make<void>();
    // fixPath rewrites PATH, so pin how this process was invoked before it does.
    const invokedAs = yield* HostProcess.InvokedAs;
    yield* fixPath({ shellEnvironmentPrepared: config.shellEnvironmentPrepared });

    const layerHttpListening = Layer.effectDiscard(
      Effect.gen(function* () {
        yield* HttpServer.HttpServer;
        const startup = yield* ServerRuntimeStartup.ServerRuntimeStartup;
        yield* startup.markHttpListening;
      }),
    );
    const layerRuntimeState = Layer.effectDiscard(
      Effect.gen(function* () {
        yield* Deferred.succeed(runtimeStateParked, undefined).pipe(Effect.orDie);
        yield* awaitActivation;
        const server = yield* HttpServer.HttpServer;
        const address = server.address;
        if (typeof address === "string" || !("port" in address)) {
          return;
        }

        const state = yield* makePersistedServerRuntimeState({
          config,
          port: address.port,
          serviceManaged: false,
        });
        yield* ownership
          .publish(state)
          .pipe(
            Effect.catchCause((cause) =>
              Effect.logWarning("Failed to persist server runtime state", { cause }),
            ),
          );
      }),
    );
    const layerRuntimeServices = ServerRuntimeStartup.layerWithOptions({
      activate: Deferred.succeed(activation, undefined).pipe(Effect.asVoid),
      abort: (error) => Deferred.die(activation, error).pipe(Effect.asVoid),
      awaitAuxiliaryParked: Effect.all(
        [
          Deferred.await(runtimeStateParked),
          Deferred.await(routesReady),
        ],
        { concurrency: "unbounded" },
      ).pipe(Effect.asVoid),
    }).pipe(Layer.provideMerge(layerRuntimeDependencies));

    const layerRoutes = HttpRouter.serve(layerMakeRoutes, {
      disableLogger: !config.logWebSocketEvents,
      routerConfig: HTTP_ROUTER_CONFIG,
    }).pipe(
      withRootRequestSpans,
      Layer.tap(() => Deferred.succeed(routesReady, undefined).pipe(Effect.orDie)),
    );
    const layerServerApplication = Layer.mergeAll(
      layerRoutes,
      layerHttpListening,
      layerRuntimeState,
    );

    return layerServerApplication.pipe(
      Layer.provideMerge(layerRuntimeServices),
      Layer.provideMerge(McpSessionRegistry.layer.pipe(Layer.provide(layerServerEnvironment))),
      Layer.provide(layerActivation),
      Layer.provideMerge(layerHttpServer),
      Layer.provide(layerApplicationObservability),
      Layer.provideMerge(FetchHttpClient.layer),
      Layer.provideMerge(AgentScopeLive.layer),
      Layer.provideMerge(agentMemoryLayer.pipe(Layer.provide(layerPersistence))),
      Layer.provideMerge(layerPlatformServices),
      Layer.provideMerge(FeatureFlags.layer),
      Layer.provide(Layer.succeed(HostProcess.InvokedAs, invokedAs)),
    );
  }),
).pipe(Layer.provide(ProcessRunner.layer));

export const runServer = Layer.launch(
  // For the layers above whose spawner requirement is not met by one of them.
  layerMakeServer.pipe(
    Layer.provide(ProcessLauncher.layerServer.pipe(Layer.provide(layerSpawner))),
  ),
);
