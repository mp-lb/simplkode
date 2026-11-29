import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import {
  backgroundCapableTurnItemTypes,
  isSettledTurnItemStatus,
} from "../providerEventRouting.ts";
import {
  isOpenExecutionNodeStatus,
  isSettledSubagentStatus,
  processBoundToolCallTypes,
  withLinkedChildThreadId,
} from "../runOwnedSubagents.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import { isTerminalProviderTurnStatus } from "./isTerminalProviderTurnStatus.ts";
import type { RootRunState } from "./RootRunState.ts";

// Runs for every provider event, including streamed text updates; avoid a per-event span.
export const trackChildLifecycle = Effect.fnUntraced(function* (
  input: RunExecutionServiceStartRootRunInput,
  state: RootRunState,
  event: ProviderAdapter.ProviderAdapterEvent,
  deliverable: boolean,
) {
  const {
    activeBackgroundTurnItems,
    activeChildProviderTurns,
    activeChildSubagents,
    eventRouting,
    inheritedBackgroundTurnItemsById,
    openRootToolCalls,
    openRunOwnedSubagents,
  } = state;
  const routing = yield* Ref.get(eventRouting);
  if (event.type === "provider_turn.updated") {
    const isRoot =
      event.providerTurn.runAttemptId === input.attempt.id ||
      event.providerTurn.id === routing.rootProviderTurnId;
    if (!isRoot) {
      yield* Ref.update(activeChildProviderTurns, (current) => {
        const next = new Set(current);
        if (isTerminalProviderTurnStatus(event.providerTurn.status)) {
          next.delete(event.providerTurn.id);
        } else {
          next.add(event.providerTurn.id);
        }
        return next;
      });
    }
  }
  if (event.type === "subagent.updated") {
    const belongsToRootRun = event.subagent.runId === input.run.id;
    const belongsToOwnedChildThread =
      event.subagent.threadId !== input.run.threadId &&
      routing.ownedThreadIds.has(event.subagent.threadId);
    if (belongsToRootRun || belongsToOwnedChildThread) {
      yield* Ref.update(activeChildSubagents, (current) => {
        const next = new Map(current);
        if (isSettledSubagentStatus(event.subagent.status)) {
          next.delete(event.subagent.id);
        } else {
          next.set(event.subagent.id, event.subagent.threadId);
        }
        return next;
      });
    }
    // Preserve childThreadId linkage for the root-run lifetime even after the subagent
    // row terminalizes, so open child-thread nodes can still be proven linked on a
    // later root interrupt. A provider records nested native subagents on the child
    // thread, runless; they die with this run too.
    if (
      belongsToRootRun ||
      (belongsToOwnedChildThread &&
        event.subagent.runId === null &&
        event.subagent.origin === "provider_native")
    ) {
      yield* Ref.update(openRunOwnedSubagents, (current) => {
        const withLink = withLinkedChildThreadId(current, event.subagent.childThreadId);
        const subagents = new Map(withLink.subagents);
        if (isSettledSubagentStatus(event.subagent.status)) {
          subagents.delete(event.subagent.id);
        } else {
          subagents.set(event.subagent.id, event.subagent);
        }
        return { ...withLink, subagents };
      });
    }
  }
  if (event.type === "node.updated") {
    const belongsToRootSubagent =
      event.node.kind === "subagent" && event.node.runId === input.run.id;
    const belongsToOwnedChildThread =
      event.node.threadId !== input.run.threadId &&
      routing.ownedThreadIds.has(event.node.threadId);
    if (
      !belongsToRootSubagent &&
      !(
        belongsToOwnedChildThread &&
        (event.node.runId === null || event.node.runId === input.run.id)
      )
    ) {
      return;
    }
    yield* Ref.update(openRunOwnedSubagents, (current) => {
      const nodes = new Map(current.nodes);
      if (isOpenExecutionNodeStatus(event.node.status)) {
        nodes.set(event.node.id, event.node);
      } else {
        nodes.delete(event.node.id);
      }
      return { ...current, nodes };
    });
  }
  if (event.type === "turn_item.updated") {
    const belongsToRootRun = event.turnItem.runId === input.run.id;
    const belongsToOwnedChildThread =
      event.turnItem.threadId !== input.run.threadId &&
      routing.ownedThreadIds.has(event.turnItem.threadId);
    const belongsToInheritedBackgroundItem =
      event.turnItem.threadId === input.run.threadId &&
      event.turnItem.runId !== null &&
      inheritedBackgroundTurnItemsById.get(event.turnItem.id) === event.turnItem.runId;
    if (
      backgroundCapableTurnItemTypes.has(event.turnItem.type) &&
      (belongsToRootRun || belongsToOwnedChildThread || belongsToInheritedBackgroundItem)
    ) {
      yield* Ref.update(activeBackgroundTurnItems, (current) => {
        const next = new Set(current);
        if (isSettledTurnItemStatus(event.turnItem.status)) {
          next.delete(event.turnItem.id);
        } else {
          next.add(event.turnItem.id);
        }
        return next;
      });
      if (
        event.turnItem.threadId === input.run.threadId &&
        processBoundToolCallTypes.has(event.turnItem.type)
      ) {
        if (isSettledTurnItemStatus(event.turnItem.status)) {
          openRootToolCalls.delete(event.turnItem.id);
        } else {
          openRootToolCalls.add(event.turnItem.id);
        }
      }
    }
    if (
      belongsToOwnedChildThread &&
      (event.turnItem.runId === null || belongsToRootRun) &&
      deliverable
    ) {
      yield* Ref.update(openRunOwnedSubagents, (current) => {
        const childTurnItems = new Map(current.childTurnItems);
        if (isSettledTurnItemStatus(event.turnItem.status)) {
          childTurnItems.delete(event.turnItem.id);
        } else {
          childTurnItems.set(event.turnItem.id, event.turnItem);
        }
        return { ...current, childTurnItems };
      });
    }
    if (belongsToRootRun && event.turnItem.type === "subagent") {
      const subagentItem = event.turnItem;
      yield* Ref.update(openRunOwnedSubagents, (current) => {
        const withLink = withLinkedChildThreadId(current, subagentItem.childThreadId);
        const turnItems = new Map(withLink.turnItems);
        if (isSettledTurnItemStatus(subagentItem.status)) {
          turnItems.delete(subagentItem.subagentId);
        } else {
          turnItems.set(subagentItem.subagentId, subagentItem);
        }
        return { ...withLink, turnItems };
      });
    }
  }
});
