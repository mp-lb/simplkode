import type { AppClient } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import type { Fleet } from "../fleet/Fleet.ts";
import type { SyncedSettingsStore } from "./makeSyncedSettings.ts";

/** Exchange on connect, batch local edits, and let the user sync immediately. */
export const syncSettings = ({
  fleet,
  synced,
}: {
  readonly fleet: Fleet["Service"];
  readonly synced: SyncedSettingsStore;
}) =>
  Effect.gen(function* () {
    const pass = (app: AppClient) =>
      Effect.gen(function* () {
        const settings = yield* synced.snapshot;
        yield* app.mergeSyncedSettings({ settings });
        yield* fleet.settingsSynced(app);
      });
    yield* fleet.whenOnline(pass);
    yield* synced.changedHere.pipe(
      Stream.debounce("1 minute"),
      Stream.runForEach(() => fleet.reachAll(pass)),
      Effect.forkScoped,
    );

    // Pull first so a newer setting on any peer reaches all the others in
    // this run. Older computers still get the usual one-way background push.
    return Effect.gen(function* () {
      const peers = yield* fleet.onlinePeers;
      const compatible = peers.filter(({ capabilities }) =>
        capabilities.includes("readSyncedSettings"),
      );
      const reads = yield* Effect.forEach(
        compatible,
        ({ client }) =>
          client.readSyncedSettings().pipe(
            Effect.timeout("10 seconds"),
            Effect.map((settings) => ({ client, settings })),
            Effect.catchCause(() => Effect.succeed(null)),
          ),
        { concurrency: "unbounded" },
      );
      // Do not apply a late reply from a disconnected or signed-out peer.
      const current = new Set(
        (yield* fleet.onlinePeers).map((peer) => peer.client),
      );
      const ready = reads
        .filter((read) => read !== null)
        .filter(({ client }) => current.has(client));
      for (const { settings } of ready) yield* synced.merge(settings);
      const results = yield* Effect.forEach(
        ready,
        ({ client }) =>
          pass(client).pipe(
            Effect.timeout("10 seconds"),
            Effect.as(true),
            Effect.catchCause(() => Effect.succeed(false)),
          ),
        { concurrency: "unbounded" },
      );
      return {
        online: peers.length,
        synced: results.filter(Boolean).length,
        outdated: peers.length - compatible.length,
      };
    });
  });
