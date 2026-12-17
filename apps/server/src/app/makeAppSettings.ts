import { join } from "node:path";
import {
  AppSettings,
  DEFAULT_INTEGRATION_SETTINGS,
  DEFAULT_ORGANIZER_INSTRUCTIONS,
  DEFAULT_REPOS_FOLDER,
} from "@mp-lb/simplkode-app";
import * as Context from "effect/Context";
import * as Layer from "effect/Layer";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { ServerConfig } from "../config.ts";
import { readStoredSettings } from "./readStoredSettings.ts";

const SettingsJson = Schema.fromJsonString(AppSettings);

/**
 * The app's settings that the server needs, stored as one row of
 * `app_settings` and kept in memory so `settings` can follow them.
 * Unreadable or missing settings fall back to the defaults; worktrees
 * default to `worktrees` in the app's data folder.
 */
const makeAppSettings = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const { dataDir } = yield* ServerConfig;
  const defaults: AppSettings = {
    reposFolder: DEFAULT_REPOS_FOLDER,
    worktreesFolder: join(dataDir, "worktrees"),
    organizerInstructions: DEFAULT_ORGANIZER_INSTRUCTIONS,
    integrations: DEFAULT_INTEGRATION_SETTINGS,
  };

  const rows = yield* sql<{ readonly settingsJson: string }>`
    SELECT settings_json AS "settingsJson" FROM app_settings WHERE id = 1
  `;
  const current = yield* SubscriptionRef.make<AppSettings>(
    readStoredSettings(rows[0]?.settingsJson, defaults),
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

export class LocalSettings extends Context.Service<LocalSettings, AppSettingsStore>()(
  "simplkode/app/LocalSettings",
) {}
export const localSettingsLayer = Layer.effect(LocalSettings, makeAppSettings);
