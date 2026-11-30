import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** A session's tags (see src/app), as a JSON array of strings. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'`;
});
