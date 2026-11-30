import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * The desktop app's own labels for sessions (see src/app). Kept apart from
 * the engine's tables, which never read it.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_session_labels (
      session_id TEXT PRIMARY KEY,
      snoozed_until TEXT,
      settled INTEGER NOT NULL DEFAULT 0
    )
  `;
});
