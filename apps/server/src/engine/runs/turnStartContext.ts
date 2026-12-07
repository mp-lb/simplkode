import * as Effect from "effect/Effect";
import * as ProviderAuthService from "../../provider/ProviderAuthService.ts";
import * as EventSink from "../storage/EventSink.ts";
import * as ContextHandoffService from "../providerSessions/ContextHandoffService.ts";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ProjectionStore from "../storage/projections/ProjectionStore.ts";
import * as ProviderSessionManager from "../providerSessions/ProviderSessionManager.ts";
import * as RunExecutionService from "./RunExecutionService.ts";
import * as RuntimePolicy from "../providerSessions/RuntimePolicy.ts";
import * as TurnItemPositionStore from "../storage/TurnItemPositionStore.ts";

/** The services starting a provider turn uses. */
export const makeTurnStartContext = Effect.fnUntraced(function* () {
  const eventSink = yield* EventSink.EventSink;
  const contextHandoffService = yield* ContextHandoffService.ContextHandoffService;
  const idAllocator = yield* IdAllocator.IdAllocator;
  const providerAuth = yield* ProviderAuthService.ProviderAuthService;
  const projectionStore = yield* ProjectionStore.ProjectionStore;
  const providerSessions = yield* ProviderSessionManager.ProviderSessionManager;
  const runExecution = yield* RunExecutionService.RunExecutionService;
  const runtimePolicy = yield* RuntimePolicy.RuntimePolicy;
  const turnItemPositions = yield* TurnItemPositionStore.TurnItemPositionStore;
  return {
    eventSink,
    contextHandoffService,
    idAllocator,
    providerAuth,
    projectionStore,
    providerSessions,
    runExecution,
    runtimePolicy,
    turnItemPositions,
  };
});

export type TurnStartContext = Effect.Success<ReturnType<typeof makeTurnStartContext>>;
