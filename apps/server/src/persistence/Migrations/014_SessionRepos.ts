import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** The repos a session works on (see src/app), as a JSON array of repo ids. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN repo_ids TEXT NOT NULL DEFAULT '[]'`;
});
