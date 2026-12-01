import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** The repos the user has told the app about (see src/app). Slugs are unique, ignoring case. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_repos (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE COLLATE NOCASE,
      local_path TEXT NOT NULL,
      remote_url TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'GitHub',
      tags_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
});
