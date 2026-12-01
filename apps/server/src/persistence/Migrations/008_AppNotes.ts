import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** The user's own notes on each session (see src/app). */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN notes TEXT NOT NULL DEFAULT ''`;
});
