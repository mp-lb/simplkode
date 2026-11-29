import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { routeProviderEvent } from "../providerEventRouting.ts";
import type { RootRunState } from "./RootRunState.ts";

// Per-event routing and lifecycle bookkeeping share the run's tracing boundary.
export const routeEvent = Effect.fnUntraced(function* (
  state: RootRunState,
  event: ProviderAdapter.ProviderAdapterEvent,
) {
  const {
    activeBackgroundTurnItems,
    activeChildProviderTurns,
    activeChildSubagents,
    childSnapshotPendingWork,
    eventRouting,
    openRunOwnedSubagents,
    pendingBackgroundProviderTurns,
    routeIdentity,
  } = state;
  const previous = yield* Ref.get(eventRouting);
  const [accepted, routing] = routeProviderEvent(event, routeIdentity, previous);
  yield* Ref.set(eventRouting, routing);
  if (
    event.type === "subagent.updated" &&
    event.subagent.childThreadId !== null &&
    previous.ownedThreadIds.has(event.subagent.childThreadId) &&
    !routing.ownedThreadIds.has(event.subagent.childThreadId)
  ) {
    const moved = event.subagent;
    const detached = yield* Ref.modify(openRunOwnedSubagents, (current) => {
      const subagentIds = new Set([moved.id]);
      for (const subagent of current.subagents.values()) {
        if (subagent.threadId === moved.childThreadId) subagentIds.add(subagent.id);
      }
      const childTurnItems = new Map(
        [...current.childTurnItems].filter(
          ([, item]) => item.threadId !== moved.childThreadId,
        ),
      );
      const turnItems = new Map(current.turnItems);
      turnItems.delete(moved.id);
      const detachedItems = new Set(
        [...current.childTurnItems.values(), ...current.turnItems.values()]
          .filter(
            (item) => item.threadId === moved.childThreadId || item.nodeId === moved.id,
          )
          .map((item) => item.id),
      );
      return [
        { itemIds: detachedItems, subagentIds },
        {
          subagents: new Map([...current.subagents].filter(([id]) => !subagentIds.has(id))),
          turnItems,
          childTurnItems,
          nodes: new Map(
            [...current.nodes].filter(
              ([id, node]) => id !== moved.id && node.threadId !== moved.childThreadId,
            ),
          ),
          linkedChildThreadIds: new Set(
            [...current.linkedChildThreadIds].filter((id) => id !== moved.childThreadId),
          ),
        },
      ];
    });
    yield* Ref.update(
      activeChildSubagents,
      (current) =>
        new Map(
          [...current].filter(
            ([id, threadId]) =>
              !detached.subagentIds.has(id) && threadId !== moved.childThreadId,
          ),
        ),
    );
    yield* Ref.update(
      activeChildProviderTurns,
      (current) => new Set([...current].filter((id) => routing.ownedProviderTurns.has(id))),
    );
    for (const id of pendingBackgroundProviderTurns) {
      if (!routing.ownedProviderTurns.has(id)) {
        pendingBackgroundProviderTurns.delete(id);
      }
    }
    // Routing now rejects the moved thread's snapshots, so none would clear its entry.
    for (const id of childSnapshotPendingWork) {
      if (!routing.ownedProviderThreadIds.has(id)) childSnapshotPendingWork.delete(id);
    }
    yield* Ref.update(
      activeBackgroundTurnItems,
      (current) => new Set([...current].filter((id) => !detached.itemIds.has(id))),
    );
  }
  return { event, accepted };
});
