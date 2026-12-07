import type * as Fiber from "effect/Fiber";
import type * as Queue from "effect/Queue";
import type * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type {
  NodeId,
  ProviderThread,
  ProviderTurn,
  ProviderThreadId,
  ProviderTurnId,
  ThreadId,
  TurnItem,
  TurnItemId,
} from "@mp-lb/simplkode-contracts";
import type { makeAssistantStreamingFilter } from "../assistantStreaming.ts";
import type {
  InheritedBackgroundTurnItemRoute,
  ProviderEventRouteIdentity,
  ProviderEventRoutingState,
} from "../providerEventRouting.ts";
import type {
  OpenRunOwnedSubagentProjection,
  ProviderTerminalEvent,
} from "../runOwnedSubagents.ts";
import type { FailedTerminalEventBuilder } from "./failedTerminalEvent.ts";

/** Wakes ingestion to deliver assistant text held back while its message is idle. */
export type IdleFlushTick = {
  readonly type: "idle_flush";
  readonly at: number;
};

/**
 * What a root run tracks while it runs, created once by `openRootRunState` and shared by the
 * steps that route, ingest and finalize its provider events.
 */
export interface RootRunState {
  readonly makeFailedTerminalEvent: FailedTerminalEventBuilder;
  readonly terminalEvent: Ref.Ref<ProviderTerminalEvent | null>;
  readonly latestTurnItemOrdinal: Ref.Ref<number>;
  readonly latestProviderThread: Ref.Ref<ProviderThread>;
  readonly latestRootProviderTurn: Ref.Ref<ProviderTurn | null>;
  readonly routeIdentity: ProviderEventRouteIdentity;
  readonly eventSubscription: ProviderAdapter.ProviderAdapterEventSubscription;
  readonly inheritedBackgroundTurnItemsById: ReadonlyMap<
    InheritedBackgroundTurnItemRoute["id"],
    InheritedBackgroundTurnItemRoute["runId"]
  >;
  readonly eventRouting: Ref.Ref<ProviderEventRoutingState>;
  readonly rootTerminalSeen: Ref.Ref<boolean>;
  readonly rootRunFinalized: Ref.Ref<boolean>;
  readonly providerThreadOwnerLost: Ref.Ref<boolean>;
  readonly pendingBackgroundProviderTurns: Set<ProviderTurnId>;
  readonly activeChildProviderTurns: Ref.Ref<ReadonlySet<ProviderTurnId>>;
  readonly activeChildSubagents: Ref.Ref<ReadonlyMap<NodeId, ThreadId>>;
  readonly activeBackgroundTurnItems: Ref.Ref<ReadonlySet<TurnItem["id"]>>;
  readonly openRunOwnedSubagents: Ref.Ref<OpenRunOwnedSubagentProjection>;
  // Open tool calls on the root thread, to end from their stored rows if the runtime is lost.
  readonly openRootToolCalls: Set<TurnItemId>;
  // The last stored root snapshot still reports background work, by flag or task roster.
  rootSnapshotPendingWork: boolean;
  // Owned child threads whose last snapshot reported pending work, such as a queued native
  // continuation. Unlike the root's, these must hold the stream past owner loss.
  readonly childSnapshotPendingWork: Set<ProviderThreadId>;
  rootTurnOwnershipChecked: boolean;
  readonly assistantStreaming: ReturnType<typeof makeAssistantStreamingFilter>;
  // Set when ingestion ends or finalization settles the run's open items, which a later
  // streaming snapshot must not reopen.
  idleFlushClosed: boolean;
  // Held text writes nothing, so its item would take a position only
  // when finally written, behind every item that began after it.
  readonly reservedHeldTurnItemIds: Set<TurnItemId>;
  // The timer only wakes ingestion. The flush runs as an ingestion step outside any provider
  // batch, so it stays ordered with routing and snapshots, and a write has committed when
  // it returns.
  readonly idleFlushTicks: Queue.Queue<IdleFlushTick>;
  idleFlushWake: { readonly at: number; readonly fiber: Fiber.Fiber<void> } | undefined;
}
