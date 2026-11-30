import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Archive replaces settled as the app's label for chats put away (see
 * src/app), and the app records where imported sessions came from, so
 * importing the same chat again replaces the earlier copy.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    ALTER TABLE app_session_labels RENAME COLUMN settled TO archived
  `;
  yield* sql`
    CREATE TABLE app_session_imports (
      session_id TEXT PRIMARY KEY,
      source TEXT NOT NULL,
      imported_at TEXT NOT NULL
    )
  `;
  yield* sql`CREATE INDEX app_session_imports_source ON app_session_imports (source)`;
});
