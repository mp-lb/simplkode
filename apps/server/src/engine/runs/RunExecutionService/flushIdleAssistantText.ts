import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import { routeProviderEvent, streamedThreadId } from "../providerEventRouting.ts";
import type { RunExecutionServiceStartRootRunInput } from "../RunExecutionService.ts";
import type { makeIngestDelivered } from "./ingestDelivered.ts";
import type { RootRunState } from "./RootRunState.ts";
import { scheduleIdleFlush } from "./scheduleIdleFlush.ts";
import { trackChildLifecycle } from "./trackChildLifecycle.ts";

/** Delivers the assistant text held back while its message was idle, on an idle flush tick. */
export const makeFlushIdleAssistantText = (
  ingestDeliveredEvents: ReturnType<typeof makeIngestDelivered>,
) => {
  const { ingestDelivered } = ingestDeliveredEvents;
  // Per-tick ingestion avoids adding a span for every idle wake.
  const flushIdleAssistantText = Effect.fnUntraced(function* (
    input: RunExecutionServiceStartRootRunInput,
    state: RootRunState,
    wokeAt: number,
  ) {
    const { assistantStreaming, eventRouting, rootRunFinalized, routeIdentity } = state;
    // A tick means its timer slept until `wokeAt`, but the wall clock can still read up
    // to a millisecond earlier; trusting it would keep the finished wake and never re-arm.
    const now = Math.max(DateTime.toEpochMillis(yield* DateTime.now), wokeAt);
    // A wake due by now has fired; a later deadline needs a new one.
    if (state.idleFlushWake !== undefined && state.idleFlushWake.at <= now)
      state.idleFlushWake = undefined;
    if (state.idleFlushClosed) return;
    const rootSettled = yield* Ref.get(rootRunFinalized);
    for (const event of assistantStreaming.takeIdleFlushes(now)) {
      // Settling the root run closed its messages; only children may still stream.
      if (rootSettled && streamedThreadId(event) === input.run.threadId) continue;
      // The held text's child may have been handed to another run since it arrived.
      if (!routeProviderEvent(event, routeIdentity, yield* Ref.get(eventRouting))[0])
        continue;
      // A failed write fails ingestion like any provider write.
      yield* ingestDelivered(input, state, event, event);
      yield* trackChildLifecycle(input, state, event, true);
    }
    yield* scheduleIdleFlush(state);
  });
  return { flushIdleAssistantText };
};
