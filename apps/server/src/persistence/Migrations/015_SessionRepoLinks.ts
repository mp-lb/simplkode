import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * A session's repos become `{ id, worktree }` links (see src/app), in
 * `repos`, replacing the list of ids; and a draft of a new chat gets the
 * repos it starts with and whether to use worktrees.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN repos TEXT NOT NULL DEFAULT '[]'`;
  const rows = yield* sql<{
    readonly sessionId: string;
    readonly repoIds: string;
  }>`SELECT session_id AS "sessionId", repo_ids AS "repoIds" FROM app_session_labels WHERE repo_ids != '[]'`;
  for (const row of rows) {
    const ids = JSON.parse(row.repoIds) as Array<string>;
    const repos = JSON.stringify(ids.map((id) => ({ id, worktree: null })));
    yield* sql`UPDATE app_session_labels SET repos = ${repos} WHERE session_id = ${row.sessionId}`;
  }
  yield* sql`ALTER TABLE app_session_labels DROP COLUMN repo_ids`;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN repo_ids_json TEXT NOT NULL DEFAULT '[]'`;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN worktrees INTEGER NOT NULL DEFAULT 0`;
});
