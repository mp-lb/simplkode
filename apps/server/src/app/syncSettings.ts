import type { AppClient } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { Fleet } from "../fleet/Fleet.ts";
import type { SyncedSettingsStore } from "./makeSyncedSettings.ts";

/**
 * Keeps the synced settings in step across the fleet: passes this
 * computer's to each other computer as it comes online, and to every one
 * online when one changes here. Each keeps the newer of each setting, so
 * they converge without passing on what they're given.
 */
export const syncSettings = (input: {
  readonly fleet: Fleet["Service"];
  readonly synced: SyncedSettingsStore;
}) =>
  Effect.gen(function* () {
    const pass = (app: AppClient) =>
      Effect.flatMap(input.synced.snapshot, (settings) =>
        app.mergeSyncedSettings({ settings }),
      );
    yield* input.fleet.whenOnline(pass);
    yield* input.synced.changedHere.pipe(
      Stream.runForEach(() => input.fleet.reachAll(pass)),
      Effect.forkScoped,
    );
  });
