import { assert, describe, it } from "@effect/vitest";
import type { AppSettings } from "@mp-lb/simplkode-app";
import * as NodeSqliteClient from "@mp-lb/simplkode-shared/nodeSqliteClient";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Stream from "effect/Stream";
import * as SubscriptionRef from "effect/SubscriptionRef";

import { runMigrations } from "../persistence/Migrations.ts";
import type { AppSettingsStore } from "./makeAppSettings.ts";
import { makePinnedTags } from "./makePinnedTags.ts";
import { makeSyncedSettings } from "./makeSyncedSettings.ts";

// The app settings, in memory: only the organizer's instructions matter.
const fakeSettings = Effect.gen(function* () {
  const current = yield* SubscriptionRef.make({
    organizerInstructions: "mine",
  } as AppSettings);
  const store: AppSettingsStore = {
    changes: SubscriptionRef.changes(current),
    get: SubscriptionRef.get(current),
    save: (settings) => SubscriptionRef.set(current, settings),
  };
  return store;
});

const setup = Effect.gen(function* () {
  yield* runMigrations();
  const pinnedTags = yield* makePinnedTags;
  const settings = yield* fakeSettings;
  const synced = yield* makeSyncedSettings({ pinnedTags, settings });
  return { pinnedTags, settings, synced };
});

describe("makeSyncedSettings", () => {
  it.effect("stamps a change made here, and says so", () =>
    Effect.gen(function* () {
      const { pinnedTags, synced } = yield* setup;
      assert.deepStrictEqual(yield* synced.snapshot, {});
      const ticked = yield* synced.changedHere.pipe(
        Stream.runHead,
        Effect.forkScoped,
      );
      yield* Effect.yieldNow;
      yield* pinnedTags.set(["work"]);
      yield* Fiber.join(ticked);
      const snapshot = yield* synced.snapshot;
      assert.deepStrictEqual(snapshot.pinnedTags?.value, ["work"]);
      assert.isUndefined(snapshot.organizerInstructions);
    }).pipe(
      Effect.scoped,
      Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
    ),
  );

  it.effect("keeps another computer's settings only where they're newer", () =>
    Effect.gen(function* () {
      const { pinnedTags, settings, synced } = yield* setup;
      yield* synced.merge({
        pinnedTags: { value: ["theirs"], changedAt: 2_000 },
        organizerInstructions: { value: "theirs", changedAt: 1_000 },
      });
      assert.deepStrictEqual(yield* pinnedTags.get, ["theirs"]);
      assert.strictEqual((yield* settings.get).organizerInstructions, "theirs");

      yield* synced.merge({
        pinnedTags: { value: ["older"], changedAt: 1_500 },
      });
      assert.deepStrictEqual(yield* pinnedTags.get, ["theirs"]);
      assert.deepStrictEqual(yield* synced.snapshot, {
        pinnedTags: { value: ["theirs"], changedAt: 2_000 },
        organizerInstructions: { value: "theirs", changedAt: 1_000 },
      });
    }).pipe(
      Effect.scoped,
      Effect.provide(NodeSqliteClient.layer({ filename: ":memory:" })),
    ),
  );
});
