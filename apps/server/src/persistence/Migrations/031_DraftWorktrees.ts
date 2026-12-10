import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Drafts hold the worktrees their launches made, until a chat takes them
 * over or the draft is deleted and they're cleaned up (see src/app).
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN made_worktrees_json TEXT NOT NULL DEFAULT '[]'`;
});
