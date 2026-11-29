import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import type {
  NodeId,
  ProviderThreadId,
  ProviderTurn,
  ProviderTurnId,
  ResponseStreamingMode,
  ThreadId,
  TurnItem,
  TurnItemId,
} from "@mp-lb/simplcode-contracts";
import { makeAssistantStreamingFilter } from "../assistantStreaming.ts";
import {
  makeProviderEventRoutingState,
  type ProviderEventRouteIdentity,
  type ProviderEventRoutingState,
} from "../providerEventRouting.ts";
import {
  emptyOpenRunOwnedSubagentProjection,
  type ProviderTerminalEvent,
} from "../runOwnedSubagents.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { FailedTerminalEventBuilder } from "./failedTerminalEvent.ts";
import type { IdleFlushTick, RootRunState } from "./RootRunState.ts";
import { RunExecutionStartError } from "./RunExecutionStartError.ts";

/**
 * Subscribes to the session's events and creates the state the run tracks while it runs.
 */
export const openRootRunState = Effect.fnUntraced(function* (
  input: RunExecutionServiceStartRootRunInput,
  responseStreamingMode: ResponseStreamingMode,
  makeFailedTerminalEvent: FailedTerminalEventBuilder,
) {
  const terminalEvent = yield* Ref.make<ProviderTerminalEvent | null>(null);
  const latestTurnItemOrdinal = yield* Ref.make(input.providerTurnOrdinal * 100);
  const latestProviderThread = yield* Ref.make(input.providerThread);
  const latestRootProviderTurn = yield* Ref.make<ProviderTurn | null>(null);
  const routeIdentity: ProviderEventRouteIdentity = {
    threadId: input.run.threadId,
    runId: input.run.id,
    attemptId: input.attempt.id,
    providerThreadId: input.providerThread.id,
  };
  const eventSubscription =
    input.session.subscribeEvents === undefined
      ? { events: input.session.events, close: Effect.void }
      : yield* input.session.subscribeEvents;
  const inheritedBackgroundTurnItems = yield* (
    input.loadInheritedBackgroundTurnItems?.() ?? Effect.succeed([])
  ).pipe(
    Effect.onError(() => eventSubscription.close),
    Effect.mapError(
      (cause) =>
        new RunExecutionStartError({
          commandId: input.commandId,
          runId: input.run.id,
          cause,
        }),
    ),
  );
  const inheritedBackgroundTurnItemsById = new Map(
    inheritedBackgroundTurnItems.map((item) => [item.id, item.runId]),
  );
  const eventRouting = yield* Ref.make<ProviderEventRoutingState>(
    makeProviderEventRoutingState({
      identity: routeIdentity,
      inheritedBackgroundTurnItems,
      providerTurnId: input.attempt.providerTurnId,
      ...(input.relatedThreadIds === undefined
        ? {}
        : { relatedThreadIds: input.relatedThreadIds }),
      ...(input.relatedProviderThreadIds === undefined
        ? {}
        : { relatedProviderThreadIds: input.relatedProviderThreadIds }),
    }),
  );
  const rootTerminalSeen = yield* Ref.make(false);
  const rootRunFinalized = yield* Ref.make(false);
  const providerThreadOwnerLost = yield* Ref.make(false);
  const pendingBackgroundProviderTurns = new Set<ProviderTurnId>();
  const activeChildProviderTurns = yield* Ref.make<ReadonlySet<ProviderTurnId>>(new Set());
  const activeChildSubagents = yield* Ref.make<ReadonlyMap<NodeId, ThreadId>>(new Map());
  const activeBackgroundTurnItems = yield* Ref.make<
    ReadonlySet<TurnItem["id"]>
  >(new Set(inheritedBackgroundTurnItemsById.keys()));
  const openRunOwnedSubagents = yield* Ref.make(emptyOpenRunOwnedSubagentProjection());
  const openRootToolCalls = new Set<TurnItemId>();
  const childSnapshotPendingWork = new Set<ProviderThreadId>();
  const assistantStreaming = makeAssistantStreamingFilter(responseStreamingMode);
  const reservedHeldTurnItemIds = new Set<TurnItemId>();
  const idleFlushTicks = yield* Queue.dropping<IdleFlushTick>(1);
  const state: RootRunState = {
    makeFailedTerminalEvent,
    terminalEvent,
    latestTurnItemOrdinal,
    latestProviderThread,
    latestRootProviderTurn,
    routeIdentity,
    eventSubscription,
    inheritedBackgroundTurnItemsById,
    eventRouting,
    rootTerminalSeen,
    rootRunFinalized,
    providerThreadOwnerLost,
    pendingBackgroundProviderTurns,
    activeChildProviderTurns,
    activeChildSubagents,
    activeBackgroundTurnItems,
    openRunOwnedSubagents,
    openRootToolCalls,
    rootSnapshotPendingWork: false,
    childSnapshotPendingWork,
    rootTurnOwnershipChecked: false,
    assistantStreaming,
    idleFlushClosed: false,
    reservedHeldTurnItemIds,
    idleFlushTicks,
    idleFlushWake: undefined,
  };
  return state;
});
