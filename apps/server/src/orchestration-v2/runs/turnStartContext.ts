import * as Effect from "effect/Effect";
import * as ProviderAuthService from "../../provider/ProviderAuthService.ts";
import * as EventSink from "../storage/EventSink.ts";
import * as ContextHandoffService from "../providerSessions/ContextHandoffService.ts";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as ProjectionStore from "../storage/projections/ProjectionStore.ts";
import * as ProviderSessionManager from "../providerSessions/ProviderSessionManager.ts";
import * as RunExecutionService from "./RunExecutionService.ts";
import * as RuntimePolicy from "../providerSessions/RuntimePolicy.ts";
import * as TurnItemPositionStore from "../storage/TurnItemPositionStore.ts";

/** The services starting a provider turn uses. */
export const makeTurnStartContext = Effect.fnUntraced(function* () {
  const eventSink = yield* EventSink.EventSinkV2;
  const contextHandoffService = yield* ContextHandoffService.ContextHandoffServiceV2;
  const idAllocator = yield* IdAllocator.IdAllocatorV2;
  const providerAuth = yield* ProviderAuthService.ProviderAuthService;
  const projectionStore = yield* ProjectionStore.ProjectionStoreV2;
  const providerSessions = yield* ProviderSessionManager.ProviderSessionManagerV2;
  const runExecution = yield* RunExecutionService.RunExecutionServiceV2;
  const runtimePolicy = yield* RuntimePolicy.RuntimePolicyV2;
  const turnItemPositions = yield* TurnItemPositionStore.TurnItemPositionStoreV2;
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
