import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** When an archived session was archived (see src/app), or null when it isn't or predates this. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN archived_at TEXT`;
});
