import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Lets a repo have no remote URL, for plain folders. SQLite can't drop a
 * column's NOT NULL, so the table is rebuilt; nothing references it.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_repos_new (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
      local_path TEXT NOT NULL,
      remote_url TEXT,
      type TEXT NOT NULL DEFAULT 'github',
      tags_json TEXT NOT NULL DEFAULT '[]',
      setup_command TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
  yield* sql`
    INSERT INTO app_repos_new (
      id, slug, local_path, remote_url, type, tags_json, setup_command,
      created_at, updated_at
    )
    SELECT id, slug, local_path, remote_url, type, tags_json, setup_command,
      created_at, updated_at
    FROM app_repos
  `;
  yield* sql`DROP TABLE app_repos`;
  yield* sql`ALTER TABLE app_repos_new RENAME TO app_repos`;
});
