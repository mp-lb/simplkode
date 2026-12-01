import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * The app's settings the server needs (one row), and repo types as ids:
 * `github`, not `GitHub` (see src/app).
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      settings_json TEXT NOT NULL
    )
  `;
  yield* sql`UPDATE app_repos SET type = 'github' WHERE type = 'GitHub'`;
});
