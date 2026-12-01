import { AppSettings, DEFAULT_REPOS_FOLDER } from "@mp-lb/simplcode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";

const SettingsJson = Schema.fromJsonString(AppSettings);
const defaults: AppSettings = { reposFolder: DEFAULT_REPOS_FOLDER };

/**
 * The app's settings that the server needs, stored as one row of
 * `app_settings` and kept in memory so `settings` can follow them.
 * Unreadable settings fall back to the defaults.
 */
export const makeAppSettings = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  const rows = yield* sql<{ readonly settingsJson: string }>`
    SELECT settings_json AS "settingsJson" FROM app_settings WHERE id = 1
  `;
  const stored = rows[0]
    ? Schema.decodeUnknownOption(SettingsJson)(rows[0].settingsJson)
    : undefined;
  const current = yield* SubscriptionRef.make<AppSettings>(
    stored && stored._tag === "Some" ? stored.value : defaults,
  );

  const save = (settings: AppSettings) =>
    Effect.gen(function* () {
      yield* sql`
        INSERT INTO app_settings (id, settings_json)
        VALUES (1, ${Schema.encodeSync(SettingsJson)(settings)})
        ON CONFLICT (id) DO UPDATE SET settings_json = excluded.settings_json
      `;
      yield* SubscriptionRef.set(current, settings);
    }).pipe(Effect.orDie);

  return {
    changes: SubscriptionRef.changes(current),
    get: SubscriptionRef.get(current),
    save,
  };
});

export type AppSettingsStore = Effect.Success<typeof makeAppSettings>;
