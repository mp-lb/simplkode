// simplkode dev tool (not from T3 Code).
import * as Effect from "effect/Effect";

/** Waits until `ready()`, checking every 50 ms; false after `ms`. */
export const until = (ready: () => boolean, ms = 15_000) =>
  Effect.gen(function* () {
    const started = Date.now();
    while (!ready()) {
      if (Date.now() - started > ms) return false;
      yield* Effect.sleep("50 millis");
    }
    return true;
  });
