import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Queue from "effect/Queue";
import type { RootRunState } from "./RootRunState.ts";

/** Arms the timer that wakes ingestion when the earliest held assistant text comes due. */
export const scheduleIdleFlush = (state: RootRunState) =>
  Effect.suspend(() => {
    const { assistantStreaming, idleFlushTicks } = state;
    const at = assistantStreaming.nextIdleFlushAt();
    if (
      state.idleFlushClosed ||
      at === null ||
      (state.idleFlushWake !== undefined && state.idleFlushWake.at <= at)
    )
      return Effect.void;
    const previous = state.idleFlushWake?.fiber;
    return Effect.gen(function* () {
      if (previous !== undefined) yield* Fiber.interrupt(previous);
      const now = DateTime.toEpochMillis(yield* DateTime.now);
      const fiber = yield* Effect.sleep(Duration.millis(Math.max(0, at - now))).pipe(
        Effect.andThen(Queue.offer(idleFlushTicks, { type: "idle_flush", at })),
        Effect.asVoid,
        Effect.forkDetach,
      );
      state.idleFlushWake = { at, fiber };
    });
  });
