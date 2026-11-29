import * as KeyedLock from "@mp-lb/simplcode-shared/KeyedLock";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FiberSet from "effect/FiberSet";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as SubscriptionRef from "effect/SubscriptionRef";
import * as ProviderInstallationGate from "@mp-lb/simplcode-provider-core/server/ProviderInstallationGate";
import * as McpProviderSessions from "@mp-lb/simplcode-provider-core/server/McpProviderSessions";
import * as ServerSettings from "../../serverSettings.ts";
import * as McpSessionRegistry from "../../mcp/McpSessionRegistry.ts";
import * as EventSink from "../storage/EventSink.ts";
import * as CommandOutputHub from "../readModels/CommandOutputHub.ts";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as ProviderEventIngestor from "../runs/ProviderEventIngestor.ts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import * as ProviderAdapterRegistry from "./ProviderAdapterRegistry.ts";
import * as ProjectionStore from "../storage/projections/ProjectionStore.ts";
import { AgentScope } from "@mp-lb/simplcode-shared/AgentScope";
import type {
  OrchestrationV2PromptSuggestion,
  ProviderSessionId,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import type { LiveSessionEntry } from "./liveSessions.ts";
import { ProviderSessionActivityError } from "./sessionManagerErrors.ts";
import type { ProviderSessionManagerV2LayerOptions } from "./ProviderSessionManager.ts";

const DEFAULT_IDLE_TIMEOUT_MS = 2 * 60 * 1000;

// Without native resume, a released session comes back as a summary of the thread, so it stays longer.
const NO_NATIVE_RESUME_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

const DEFAULT_MAX_IDLE_PIN_MS = 4 * 60 * 60 * 1000;

/**
 * What the session manager's parts share: its services, the live sessions, their locks and
 * idle timing.
 */
export const makeSessionManagerContext = Effect.fnUntraced(function* (options: ProviderSessionManagerV2LayerOptions) {
  const registry = yield* ProviderAdapterRegistry.ProviderAdapterRegistryV2;
  const fileSystem = yield* FileSystem.FileSystem;
  const mcpSessionRegistry = yield* McpSessionRegistry.McpSessionRegistry;
  const mcpSessions = yield* McpProviderSessions.McpProviderSessions;
  const serverSettings = yield* Effect.serviceOption(ServerSettings.ServerSettingsService);
  const eventSink = yield* EventSink.EventSinkV2;
  const commandOutput = yield* CommandOutputHub.CommandOutputHub;
  const promptSuggestionStore = yield* SubscriptionRef.make<
    ReadonlyMap<ThreadId, NonNullable<OrchestrationV2PromptSuggestion>>
  >(new Map());
  const idAllocator = yield* IdAllocator.IdAllocatorV2;
  const providerEventIngestor = yield* ProviderEventIngestor.ProviderEventIngestorV2;
  const projectionStore = yield* ProjectionStore.ProjectionStoreV2;
  const agentScope = yield* AgentScope;
  const installationGate = yield* ProviderInstallationGate.ProviderInstallationGate;
  // Labs flag, read live: Codex per turn (its shared session outlives a toggle), Claude per query.
  // Unreadable settings keep it off.
  const promptSuggestionsEnabled = Option.isNone(serverSettings)
    ? Effect.succeed(false)
    : serverSettings.value.getSettings.pipe(
        Effect.map((settings) => settings.promptSuggestionsEnabled),
        Effect.orElseSucceed(() => false),
      );
  const layerScope = yield* Effect.scope;
  // Group signals stop providers before restart capture; drop post-signal events so recovery owns that state.
  const shutdownSignal = { received: false };
  const onShutdownSignal = () => {
    shutdownSignal.received = true;
  };
  yield* Effect.acquireRelease(
    Effect.sync(() => {
      process.on("SIGINT", onShutdownSignal);
      process.on("SIGTERM", onShutdownSignal);
    }),
    () =>
      Effect.sync(() => {
        process.off("SIGINT", onShutdownSignal);
        process.off("SIGTERM", onShutdownSignal);
      }),
  );
  const sessions = yield* Ref.make(new Map<string, LiveSessionEntry>());
  // Retry per released entry; reusing ids must not lose cleanup for earlier threads.
  const releaseRecordRetries = yield* FiberSet.make();
  const nextSubscriberId = yield* Ref.make(0);
  const sessionOpen = yield* KeyedLock.make<ProviderSessionId>();
  const threadAttachment = yield* KeyedLock.make<string>();
  const threadAttachmentKey = (input: {
    readonly providerSessionId: ProviderSessionId;
    readonly threadId: ThreadId;
  }) => `${input.providerSessionId}\u0000${input.threadId}`;
  const idleTimeoutFor = (runtime: ProviderAdapter.ProviderAdapterV2SessionRuntime) =>
    Math.max(
      1,
      options.idleTimeoutMs ??
        (runtime.providerSession.capabilities.turns.supportsNativeResume === true
          ? DEFAULT_IDLE_TIMEOUT_MS
          : NO_NATIVE_RESUME_IDLE_TIMEOUT_MS),
    );
  const maxIdlePinMs = Math.max(0, options.maxIdlePinMs ?? DEFAULT_MAX_IDLE_PIN_MS);

  const cancelIdleFiber = (fiber: Fiber.Fiber<void, never> | null) =>
    fiber === null ? Effect.void : Fiber.interrupt(fiber).pipe(Effect.ignore);

  const withActivityError = <A, E, R>(
    providerSessionId: ProviderSessionId,
    effect: Effect.Effect<A, E, R>,
  ): Effect.Effect<A, ProviderSessionActivityError, R> =>
    effect.pipe(
      Effect.catchCause((cause) =>
        Effect.fail(
          new ProviderSessionActivityError({
            providerSessionId,
            cause,
          }),
        ),
      ),
    );
  return {
    options,
    registry,
    fileSystem,
    mcpSessionRegistry,
    mcpSessions,
    serverSettings,
    eventSink,
    commandOutput,
    promptSuggestionStore,
    idAllocator,
    providerEventIngestor,
    projectionStore,
    agentScope,
    installationGate,
    promptSuggestionsEnabled,
    layerScope,
    shutdownSignal,
    onShutdownSignal,
    sessions,
    releaseRecordRetries,
    nextSubscriberId,
    sessionOpen,
    threadAttachment,
    threadAttachmentKey,
    idleTimeoutFor,
    maxIdlePinMs,
    cancelIdleFiber,
    withActivityError,
  };
});

export type SessionManagerContext = Effect.Success<ReturnType<typeof makeSessionManagerContext>>;
