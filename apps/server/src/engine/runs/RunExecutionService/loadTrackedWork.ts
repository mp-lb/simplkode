import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import type {
  ExecutionNode,
  NodeId,
  Subagent,
  ThreadId,
  TurnItem,
  TurnItemId,
} from "@mp-lb/simplcode-contracts";
import { isSettledTurnItemStatus } from "../providerEventRouting.ts";
import { isOpenExecutionNodeStatus, isSettledSubagentStatus } from "../runOwnedSubagents.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { RootRunState } from "./RootRunState.ts";

// The stored rows of the work this run still tracks as open on the given threads.
export const loadTrackedWork = Effect.fn("RunExecutionService.loadTrackedWork")(function* (
  input: RunExecutionServiceStartRootRunInput,
  state: RootRunState,
  threadIds: Iterable<ThreadId>,
) {
  const { openRootToolCalls, openRunOwnedSubagents } = state;
  const open = yield* Ref.get(openRunOwnedSubagents);
  const subagents = new Map<NodeId, Subagent>();
  const nodes = new Map<NodeId, ExecutionNode>();
  const turnItems = new Map<TurnItemId, TurnItem>();
  if (input.loadUnsettledWork === undefined) return { subagents, nodes, turnItems };
  const trackedItemIds = new Set<TurnItemId>([
    ...openRootToolCalls.keys(),
    ...open.childTurnItems.keys(),
    ...[...open.turnItems.values()].map((item) => item.id),
  ]);
  for (const threadId of new Set(threadIds)) {
    const stored = yield* input.loadUnsettledWork(
      threadId,
      [...open.nodes.values(), ...open.subagents.values()]
        .filter((record) => record.threadId === threadId)
        .map((record) => record.id),
    );
    for (const subagent of stored.subagents) {
      if (open.subagents.has(subagent.id) && !isSettledSubagentStatus(subagent.status)) {
        subagents.set(subagent.id, subagent);
      }
    }
    for (const node of stored.nodes) {
      if (open.nodes.has(node.id) && isOpenExecutionNodeStatus(node.status)) {
        nodes.set(node.id, node);
      }
    }
    for (const item of stored.turnItems) {
      if (trackedItemIds.has(item.id) && !isSettledTurnItemStatus(item.status)) {
        turnItems.set(item.id, item);
      }
    }
  }
  return { subagents, nodes, turnItems };
});
