import type { ApplicationStoredEvent } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import * as OrchestrationEventStore from "../../persistence/OrchestrationEventStore.ts";

/**
 * Skip routine transcript updates in child threads. Nested subagent tasks
 * still change the working count on the root session.
 */
const changesThreadList = (
  stored: ApplicationStoredEvent,
  subagentThreadIds: Set<string>,
): boolean => {
  const { event } = stored;
  if (event.type === "thread.created") {
    if (event.payload.lineage.relationshipToParent === "subagent") {
      subagentThreadIds.add(event.threadId);
    }
    return true;
  }
  if (event.type === "thread.deleted") return true;
  return !(
    subagentThreadIds.has(event.threadId) &&
    (event.type === "node.updated" ||
      (event.type === "turn-item.updated" && event.payload.type !== "subagent") ||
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
