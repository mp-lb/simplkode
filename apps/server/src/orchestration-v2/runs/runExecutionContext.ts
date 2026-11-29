import * as Effect from "effect/Effect";
import * as ServerSettings from "../../serverSettings.ts";
import * as EventSink from "../storage/EventSink.ts";
import * as IdAllocator from "@mp-lb/simplcode-provider-core/server/IdAllocator";
import * as ProviderEventIngestor from "./ProviderEventIngestor.ts";
import * as ThreadCommandExecutor from "../commands/ThreadCommandExecutor.ts";
import * as TurnItemPositionStore from "../storage/TurnItemPositionStore.ts";

/** The services running a turn uses. */
export const makeRunExecutionContext = Effect.fnUntraced(function* () {
  const scope = yield* Effect.scope;
  const eventSink = yield* EventSink.EventSinkV2;
  const idAllocator = yield* IdAllocator.IdAllocatorV2;
  const providerEventIngestor = yield* ProviderEventIngestor.ProviderEventIngestorV2;
  const serverSettings = yield* ServerSettings.ServerSettingsService;
  const turnItemPositions = yield* TurnItemPositionStore.TurnItemPositionStoreV2;
  const threadCommands = yield* ThreadCommandExecutor.ThreadCommandExecutor;
  return {
    scope,
    eventSink,
    idAllocator,
    providerEventIngestor,
    serverSettings,
    turnItemPositions,
    threadCommands,
  };
});

export type RunExecutionContext = Effect.Success<ReturnType<typeof makeRunExecutionContext>>;
