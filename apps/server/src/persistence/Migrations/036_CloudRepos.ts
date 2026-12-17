import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

// Track deletions only for accounts that previously synced the repo. Renaming
// a slug removes its old entry. Neither operation touches a checkout.
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`CREATE TABLE app_cloud_repos (
    account TEXT NOT NULL, slug TEXT COLLATE NOCASE NOT NULL, removed_at INTEGER,
    PRIMARY KEY (account, slug)
  )`;
  yield* sql`CREATE TRIGGER app_cloud_delete AFTER DELETE ON app_repos BEGIN
    UPDATE app_cloud_repos SET removed_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
    WHERE slug = OLD.slug AND removed_at IS NULL;
  END`;
  yield* sql`CREATE TRIGGER app_cloud_rename AFTER UPDATE ON app_repos
    WHEN lower(OLD.slug) != lower(NEW.slug) OR NEW.type != 'github' BEGIN
    UPDATE app_cloud_repos SET removed_at = CAST(unixepoch('subsec') * 1000 AS INTEGER)
    WHERE slug = OLD.slug AND removed_at IS NULL;
  END`;
});
