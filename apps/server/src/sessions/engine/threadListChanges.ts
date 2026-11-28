import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { shouldPublishShellApplicationEvent } from "../../orchestration-v2/ShellStream.ts";
import * as OrchestrationEventStore from "../../persistence/OrchestrationEventStore.ts";

/** Emits whenever an event that changes the thread list is stored. */
export const threadListChanges = Stream.unwrap(
  Effect.gen(function* () {
    const events = yield* OrchestrationEventStore.OrchestrationEventStore;
    const subagentThreadIds = new Set<string>();
    return events.streamProjectedApplicationEvents({
      afterSequence: yield* events.latestApplicationSequence,
      project: (event) => ({ sequence: event.sequence }),
      filter: (event) =>
        shouldPublishShellApplicationEvent(event, subagentThreadIds),
    });
  }),
);
