import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** Each repo's setup command, run in its new worktrees; empty for none. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_repos ADD COLUMN setup_command TEXT NOT NULL DEFAULT ''`;
});
