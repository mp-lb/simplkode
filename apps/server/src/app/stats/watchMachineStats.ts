import type { MachineStats } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Stream from "effect/Stream";
import type { ServerConfig } from "../../config.ts";
import type { AppSettingsStore } from "../makeAppSettings.ts";
import { makeCpuSampler } from "./makeCpuSampler.ts";
import { measureStorage } from "./measureStorage.ts";
import { readMemory } from "./readMemory.ts";

/**
 * This machine's CPU and memory every second, with the disk space chats
 * take, measured when watching starts and every five minutes. Anything
 * that fails to read is null, and never stops the rest.
 */
export const watchMachineStats = (deps: {
  readonly config: Pick<ServerConfig["Service"], "dataDir" | "chatsDir">;
  readonly settings: AppSettingsStore;
  readonly agentMemory: Effect.Effect<NonNullable<MachineStats["agentMemory"]>>;
}): Stream.Stream<MachineStats> =>
  Stream.unwrap(
    Effect.gen(function* () {
      const storage = yield* Ref.make<number | null>(null);
      yield* Effect.gen(function* () {
        const { worktreesFolder } = yield* deps.settings.get;
        const bytes = yield* Effect.promise(() =>
          measureStorage({ ...deps.config, worktreesFolder }),
        );
        yield* Ref.set(storage, bytes);
      }).pipe(
        Effect.catchCause(() => Effect.void),
        Effect.repeat(Schedule.spaced("5 minutes")),
        Effect.forkScoped,
      );
      const cpu = makeCpuSampler();
      cpu();
      return Stream.fromEffectSchedule(
        Effect.gen(function* () {
          return {
            cpuPercent: cpu(),
            memory: readMemory(),
            agentMemory: yield* deps.agentMemory,
            storageBytes: yield* Ref.get(storage),
          };
        }),
        Schedule.spaced("1 second"),
      );
    }),
  );
