import type { ApplicationStoredEvent } from "@mp-lb/simplcode-contracts";
import { turnItemCanChangeUserWait } from "@mp-lb/simplcode-shared/agentAwareness";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as OrchestrationEventStore from "../../persistence/OrchestrationEventStore.ts";

/**
 * Whether a stored event can change the thread list. A subagent's own progress
 * (its transcript, turns and tool calls) can't, so it's skipped; the set
 * remembers which threads are subagents as their creation events go by.
 */
const changesThreadList = (
  stored: ApplicationStoredEvent,
  subagentThreadIds: Set<string>,
): boolean => {
  if ("aggregateKind" in stored) return true;
  const { event } = stored;
  if (event.type === "thread.created") {
    if (event.payload.lineage.relationshipToParent === "subagent") {
      subagentThreadIds.add(event.threadId);
    }
    return true;
  }
  if (event.type === "thread.deleted") return true;
  if (
    event.type === "turn-item.updated" &&
    turnItemCanChangeUserWait(event.payload)
  ) {
    return true;
  }
  return !(
    subagentThreadIds.has(event.threadId) &&
    (event.type === "node.updated" ||
      event.type === "turn-item.updated" ||
      event.type === "provider-turn.updated" ||
      event.type === "message.updated")
  );
};

/** Emits whenever an event that changes the thread list is stored. */
export const threadListChanges = Stream.unwrap(
  Effect.gen(function* () {
    const events = yield* OrchestrationEventStore.OrchestrationEventStore;
    const subagentThreadIds = new Set<string>();
    return events.streamProjectedApplicationEvents({
      afterSequence: yield* events.latestApplicationSequence,
      project: (event) => ({ sequence: event.sequence }),
      filter: (event) => changesThreadList(event, subagentThreadIds),
    });
  }),
);
