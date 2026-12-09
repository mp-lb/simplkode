import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** Jobs say when they ended, so finished ones can stay as history. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_jobs ADD COLUMN finished_at TEXT`;
});
