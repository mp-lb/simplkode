import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * An archived session's worktree cleanup (see src/app): null when there's
 * none, or JSON while it's under way or stuck.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN cleanup TEXT`;
});
