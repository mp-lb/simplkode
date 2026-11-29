import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import type { RootRunState } from "./RootRunState.ts";

/** Stops idle flushes once ingestion ends, interrupting a pending wake. */
export const closeIdleFlush = (state: RootRunState) =>
  Effect.suspend(() => {
    state.idleFlushClosed = true;
    const wake = state.idleFlushWake;
    state.idleFlushWake = undefined;
    return wake === undefined ? Effect.void : Fiber.interrupt(wake.fiber);
  });
