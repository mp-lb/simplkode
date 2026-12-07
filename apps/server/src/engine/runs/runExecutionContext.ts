import * as Effect from "effect/Effect";
import * as ServerSettings from "../../serverSettings.ts";
import * as EventSink from "../storage/EventSink.ts";
import * as IdAllocator from "@mp-lb/simplkode-provider-core/server/IdAllocator";
import * as ProviderEventIngestor from "./ProviderEventIngestor.ts";
import * as ThreadCommandExecutor from "../commands/ThreadCommandExecutor.ts";
import * as TurnItemPositionStore from "../storage/TurnItemPositionStore.ts";

/** The services running a turn uses. */
export const makeRunExecutionContext = Effect.fnUntraced(function* () {
  const scope = yield* Effect.scope;
  const eventSink = yield* EventSink.EventSink;
  const idAllocator = yield* IdAllocator.IdAllocator;
  const providerEventIngestor = yield* ProviderEventIngestor.ProviderEventIngestor;
  const serverSettings = yield* ServerSettings.ServerSettingsService;
  const turnItemPositions = yield* TurnItemPositionStore.TurnItemPositionStore;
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
