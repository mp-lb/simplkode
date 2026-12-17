import * as Migrator from "effect/sql/Migrator";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

import Migration0001 from "./Migrations/001_Baseline.ts";
import Migration0002 from "./Migrations/002_AppSessionLabels.ts";
import Migration0003 from "./Migrations/003_AppArchiveAndImports.ts";
import Migration0004 from "./Migrations/004_AppPins.ts";
import Migration0005 from "./Migrations/005_UploadsAndDrafts.ts";
import Migration0007 from "./Migrations/007_AppRead.ts";
import Migration0008 from "./Migrations/008_AppNotes.ts";
import Migration0006 from "./Migrations/006_AppTags.ts";
import Migration0009 from "./Migrations/009_DraftLabels.ts";
import Migration0010 from "./Migrations/010_PinPositions.ts";
import Migration0011 from "./Migrations/011_AppRepos.ts";
import Migration0012 from "./Migrations/012_AppSettingsAndRepoTypes.ts";
import Migration0013 from "./Migrations/013_RepoUuids.ts";
import Migration0014 from "./Migrations/014_SessionRepos.ts";
import Migration0015 from "./Migrations/015_SessionRepoLinks.ts";
import Migration0016 from "./Migrations/016_Organizer.ts";
import Migration0017 from "./Migrations/017_RepoSetupCommands.ts";
import Migration0018 from "./Migrations/018_DraftOrganizer.ts";
import Migration0019 from "./Migrations/019_NullableRepoRemotes.ts";
import Migration0020 from "./Migrations/020_PinnedTags.ts";
import Migration0021 from "./Migrations/021_SessionCleanup.ts";
import Migration0022 from "./Migrations/022_RepoRemotes.ts";
import Migration0023 from "./Migrations/023_ArchivedAt.ts";
import Migration0024 from "./Migrations/024_DraftSchedules.ts";
import Migration0025 from "./Migrations/025_RepoPins.ts";
import Migration0026 from "./Migrations/026_Jobs.ts";
import Migration0027 from "./Migrations/027_RepoDescriptions.ts";
import Migration0028 from "./Migrations/028_RepoEmojis.ts";
import Migration0029 from "./Migrations/029_TokenUsage.ts";
import Migration0030 from "./Migrations/030_JobHistory.ts";
import Migration0031 from "./Migrations/031_DraftWorktrees.ts";
import Migration0032 from "./Migrations/032_SnoozeNotes.ts";
import Migration0033 from "./Migrations/033_SyncedSettings.ts";
import Migration0034 from "./Migrations/034_Locks.ts";
import Migration0035 from "./Migrations/035_DraftCreators.ts";
import Migration0036 from "./Migrations/036_CloudRepos.ts";
import Migration0037 from "./Migrations/037_SessionDraftCreator.ts";

// simplkode: T3 Code's migration history is collapsed into one baseline. Add
// schema changes as new entries after it.
const migrationEntries = [
  [1, "Baseline", Migration0001],
  [2, "AppSessionLabels", Migration0002],
  [3, "AppArchiveAndImports", Migration0003],
  [4, "AppPins", Migration0004],
  [5, "UploadsAndDrafts", Migration0005],
  [6, "AppTags", Migration0006],
  [7, "AppRead", Migration0007],
  [8, "AppNotes", Migration0008],
  [9, "DraftLabels", Migration0009],
  [10, "PinPositions", Migration0010],
  [11, "AppRepos", Migration0011],
  [12, "AppSettingsAndRepoTypes", Migration0012],
  [13, "RepoUuids", Migration0013],
  [14, "SessionRepos", Migration0014],
  [15, "SessionRepoLinks", Migration0015],
  [16, "Organizer", Migration0016],
  [17, "RepoSetupCommands", Migration0017],
  [18, "DraftOrganizer", Migration0018],
  [19, "NullableRepoRemotes", Migration0019],
  [20, "PinnedTags", Migration0020],
  [21, "SessionCleanup", Migration0021],
  [22, "RepoRemotes", Migration0022],
  [23, "ArchivedAt", Migration0023],
  [24, "DraftSchedules", Migration0024],
  [25, "RepoPins", Migration0025],
  [26, "Jobs", Migration0026],
  [27, "RepoDescriptions", Migration0027],
  [28, "RepoEmojis", Migration0028],
  [29, "TokenUsage", Migration0029],
  [30, "JobHistory", Migration0030],
  [31, "DraftWorktrees", Migration0031],
  [32, "SnoozeNotes", Migration0032],
  [33, "SyncedSettings", Migration0033],
  [34, "Locks", Migration0034],
  [35, "DraftCreators", Migration0035],
  [36, "CloudRepos", Migration0036],
  [37, "SessionDraftCreator", Migration0037],
] as const;

export const migrationManifest = migrationEntries.map(
  ([id, name]) => [id, name] as const,
);

const loader = Migrator.fromRecord(
  Object.fromEntries(
    migrationEntries.map(([id, name, migration]) => [
      `${id}_${name}`,
      migration,
    ]),
  ),
);

const latestMigrationId = Math.max(...migrationEntries.map(([id]) => id));

// Mirrors the Migrator, which runs only ids above the highest recorded.
export const hasPendingMigrations = Effect.fn("hasPendingMigrations")(
  function* () {
    const sql = yield* SqlClient.SqlClient;
    const tables = yield* sql`
    SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'effect_sql_migrations'
  `;
    if (tables.length === 0) return true;
    const rows = yield* sql<{ readonly latestId: number | null }>`
    SELECT MAX(migration_id) AS latestId FROM effect_sql_migrations
  `;
    return (rows[0]?.latestId ?? 0) < latestMigrationId;
  },
);

const run = Migrator.make({});

// A current database is left alone: the Migrator would take the write lock, which a CLI must
// not contend for with a running server.
export const runMigrations = Effect.fn("runMigrations")(function* () {
  if (!(yield* hasPendingMigrations())) {
    yield* Effect.logDebug("Database schema is current");
    return [];
  }
  const executed = yield* run({ loader });
  yield* Effect.log("Database migrations ran").pipe(
    Effect.annotateLogs({
      migrations: executed.map(([id, name]) => `${id}_${name}`),
    }),
  );
  return executed;
});
