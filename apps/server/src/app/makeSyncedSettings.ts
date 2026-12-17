import {
  DEFAULT_INTEGRATION_SETTINGS,
  DEFAULT_ORGANIZER_INSTRUCTIONS,
  type SyncedSettings,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Semaphore from "effect/Semaphore";
import * as SqlClient from "effect/sql/SqlClient";
import * as Stream from "effect/Stream";
import type { AppSettingsStore } from "./makeAppSettings.ts";
import type { PinnedTagsStore } from "./makePinnedTags.ts";

type Name = keyof SyncedSettings;
type Values = { [K in Name]: NonNullable<SyncedSettings[K]>["value"] };

const names: ReadonlyArray<Name> = [
  "pinnedTags",
  "organizerInstructions",
  "integrations",
];

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/**
 * The settings synced across the fleet (`SyncedSettings`), over the stores
 * that keep them: when each last changed here, in `app_synced_settings`.
 * It notices changes made here (any way they're made) and stamps them now;
 * `merge` keeps another computer's where they're newer, with their stamps.
 */
export const makeSyncedSettings = (stores: {
  readonly pinnedTags: PinnedTagsStore;
  readonly settings: AppSettingsStore;
}) =>
  Effect.gen(function* () {
    const sql = yield* SqlClient.SqlClient;
    const rows = yield* sql<{
      readonly name: string;
      readonly changedAt: number;
    }>`
      SELECT name, changed_at AS "changedAt" FROM app_synced_settings
    `;
    const stamps = new Map(rows.map((row) => [row.name, row.changedAt]));

    const read = Effect.gen(function* () {
      const values: Values = {
        integrations: (yield* stores.settings.get).integrations,
        pinnedTags: yield* stores.pinnedTags.get,
        organizerInstructions: (yield* stores.settings.get)
          .organizerInstructions,
      };
      return values;
    });

    const keepStamp = (name: Name, changedAt: number) =>
      Effect.gen(function* () {
        yield* sql`
          INSERT INTO app_synced_settings (name, changed_at)
          VALUES (${name}, ${changedAt})
          ON CONFLICT (name) DO UPDATE SET changed_at = excluded.changed_at
        `;
        stamps.set(name, changedAt);
      }).pipe(Effect.orDie);

    // What the settings were last seen as: a change from this is made here,
    // unless `merge` put it there first.
    let last = yield* read;
    // Settings that predate change tracking seed an empty account but never
    // beat an explicitly timed change.
    const defaults: Values = {
      pinnedTags: [],
      organizerInstructions: DEFAULT_ORGANIZER_INSTRUCTIONS,
      integrations: DEFAULT_INTEGRATION_SETTINGS,
    };
    for (const name of names)
      if (!stamps.has(name) && !same(last[name], defaults[name]))
        yield* keepStamp(name, 1);

    // A manual sync can arrive before the change stream has run.
    const lock = yield* Semaphore.make(1);
    const recordChanges = Effect.gen(function* () {
      const now = yield* read;
      const changed = names.filter((name) => !same(now[name], last[name]));
      last = now;
      if (changed.length === 0) return;
      const at = Date.now();
      for (const name of changed) yield* keepStamp(name, at);
    });
    yield* Stream.merge(
      stores.pinnedTags.changes,
      stores.settings.changes,
    ).pipe(
      Stream.runForEach(() => lock.withPermits(1)(recordChanges)),
      Effect.forkScoped,
    );

    const apply = <N extends Name>(name: N, value: Values[N]) =>
      name === "pinnedTags"
        ? stores.pinnedTags.set(value as Values["pinnedTags"])
        : Effect.flatMap(stores.settings.get, (settings) =>
            stores.settings.save({
              ...settings,
              [name]: value,
            }),
          );

    return {
      /** This computer's synced settings, each it has changed with when. */
      snapshot: Effect.gen(function* () {
        yield* recordChanges;
        const values = yield* read;
        const settings: { -readonly [N in Name]?: SyncedSettings[N] } = {};
        for (const name of names) {
          const changedAt = stamps.get(name);
          if (changedAt !== undefined)
            Object.assign(settings, {
              [name]: { value: values[name], changedAt },
            });
        }
        return settings as SyncedSettings;
      }).pipe(lock.withPermits(1)),
      /** Keeps each of another computer's settings that changed later. */
      merge: (incoming: SyncedSettings) =>
        Effect.gen(function* () {
          yield* recordChanges;
          for (const name of names) {
            const theirs = incoming[name];
            if (
              !theirs ||
              theirs.changedAt < (stamps.get(name) ?? 0) ||
              (theirs.changedAt === stamps.get(name) &&
                same(theirs.value, last[name]))
            )
              continue;
            last = { ...last, [name]: theirs.value };
            yield* keepStamp(name, theirs.changedAt);
            yield* apply(name, theirs.value);
          }
        }).pipe(lock.withPermits(1)),
    };
  });

export type SyncedSettingsStore = Effect.Success<
  ReturnType<typeof makeSyncedSettings>
>;
