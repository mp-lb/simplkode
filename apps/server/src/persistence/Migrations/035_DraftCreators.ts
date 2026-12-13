import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Drafts remember the chat whose agent created them, which alone can
 * change or delete them, and when that agent last saved them (see src/app).
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN created_by TEXT`;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN agent_saved_at TEXT`;
});
