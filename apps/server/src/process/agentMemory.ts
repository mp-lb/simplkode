import {
  DEFAULT_MEMORY_LIMITS,
  type MachineStats,
  type MemoryLimits,
} from "@mp-lb/simplkode-app";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Semaphore from "effect/Semaphore";
import { LocalSettings, localSettingsLayer } from "../app/makeAppSettings.ts";
import { readMemory } from "../app/stats/readMemory.ts";

type Stats = NonNullable<MachineStats["agentMemory"]>;

export function agentSliceMemoryLimits(
  total: number,
  swap: boolean,
  limits: MemoryLimits,
) {
  // Without swap MemoryHigh can stall every agent indefinitely.
  return {
    high:
      swap && limits.throttle < 100
        ? Math.floor((total * limits.throttle) / 100)
        : "infinity",
    max:
      limits.max === 100 ? "infinity" : Math.floor((total * limits.max) / 100),
  };
}

export const makeLaunchGate = (
  limits: Effect.Effect<MemoryLimits>,
  sample = readMemory,
) =>
  Effect.gen(function* () {
    const queue = yield* Semaphore.make(1);
    let waiting = 0;
    const blocked = (pause: number) => {
      if (pause === 100) return false;
      const memory = sample();
      return (
        memory !== null && memory.usedBytes * 100 >= memory.totalBytes * pause
      );
    };
    const admit = Effect.gen(function* () {
      const { pause } = yield* limits;
      if (pause === 100 || (!waiting && !blocked(pause))) return;
      yield* Effect.acquireUseRelease(
        Effect.sync(() => {
          waiting++;
        }),
        () =>
          queue.withPermits(1)(
            Effect.gen(function* () {
              // Recheck between queued launches so they don't all resume on one reading.
              if ((yield* limits).pause === 100) return;
              do {
                yield* Effect.sleep("1 second");
              } while (blocked((yield* limits).pause));
            }),
          ),
        () =>
          Effect.sync(() => {
            waiting--;
          }),
      );
    });
    return { admit, waiting: () => waiting };
  });

const make = Effect.gen(function* () {
  const settings = yield* LocalSettings;
  const limits = settings.get.pipe(
    Effect.map((s) => s.memoryLimits ?? DEFAULT_MEMORY_LIMITS),
  );
  const gate = yield* makeLaunchGate(limits);
  let enforcement: Stats["enforcement"] = "unavailable";
  let usage: Effect.Effect<number | null> = Effect.succeed(null);
  return {
    limits,
    changes: settings.changes,
    admit: gate.admit,
    report(state: Stats["enforcement"], read: Effect.Effect<number | null>) {
      enforcement = state;
      usage = read;
    },
    stats: Effect.gen(function* () {
      return { usedBytes: yield* usage, enforcement, waiting: gate.waiting() };
    }),
  };
});

export class AgentMemory extends Context.Service<
  AgentMemory,
  Effect.Success<typeof make>
>()("simplkode/AgentMemory") {}
export const agentMemoryLayer = Layer.effect(AgentMemory, make).pipe(
  Layer.provide(localSettingsLayer),
);
