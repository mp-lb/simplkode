import { assert, describe, it } from "@effect/vitest";
import { DEFAULT_MEMORY_LIMITS, MemoryLimits } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Schema from "effect/Schema";
import * as TestClock from "effect/testing/TestClock";
import { agentSliceMemoryLimits, makeLaunchGate } from "./agentMemory.ts";

describe("agent memory", () => {
  it("scales both limits and avoids throttling hosts without swap", () => {
    assert.deepStrictEqual(
      agentSliceMemoryLimits(1000, true, DEFAULT_MEMORY_LIMITS),
      { high: 600, max: 750 },
    );
    assert.deepStrictEqual(
      agentSliceMemoryLimits(2000, false, DEFAULT_MEMORY_LIMITS),
      { high: "infinity", max: 1500 },
    );
    for (const patch of [
      { pause: 0 },
      { max: 101 },
      { throttle: 20.5 },
      { throttle: 75 },
    ]) {
      assert.isFalse(
        Schema.is(MemoryLimits)({ ...DEFAULT_MEMORY_LIMITS, ...patch }),
      );
    }
  });

  it.effect(
    "queues at the threshold, releases one at a time and honors edits",
    () =>
      Effect.gen(function* () {
        let pause = 85;
        const gate = yield* makeLaunchGate(
          Effect.sync(() => ({ ...DEFAULT_MEMORY_LIMITS, pause })),
          () => ({ usedBytes: 85, totalBytes: 100 }),
        );
        const first = yield* gate.admit.pipe(Effect.forkChild);
        const second = yield* gate.admit.pipe(Effect.forkChild);
        yield* TestClock.adjust("2 seconds");
        assert.strictEqual(gate.waiting(), 2);
        pause = 90;
        yield* TestClock.adjust("1 second");
        assert.strictEqual(gate.waiting(), 1);
        yield* TestClock.adjust("1 second");
        yield* Fiber.join(first);
        yield* Fiber.join(second);
        assert.strictEqual(gate.waiting(), 0);
      }),
  );

  it.effect("drops cancelled launches and fails open on unreadable stats", () =>
    Effect.gen(function* () {
      let available = true;
      const gate = yield* makeLaunchGate(
        Effect.succeed(DEFAULT_MEMORY_LIMITS),
        () => (available ? { usedBytes: 95, totalBytes: 100 } : null),
      );
      const pending = yield* gate.admit.pipe(Effect.forkChild);
      yield* TestClock.adjust("1 second");
      assert.strictEqual(gate.waiting(), 1);
      yield* Fiber.interrupt(pending);
      assert.strictEqual(gate.waiting(), 0);
      available = false;
      yield* gate.admit;
    }),
  );
});
