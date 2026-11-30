import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** When a session was pinned (see src/app), or null when it isn't. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN pinned_at TEXT`;
});
