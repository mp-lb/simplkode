import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Background jobs (see src/app/jobs), one row each with its task, state and
 * outcome as JSON. Archived sessions' worktree cleanups, which were kept in
 * their labels, become jobs.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_jobs (
      id TEXT PRIMARY KEY,
      task TEXT NOT NULL,
      state TEXT NOT NULL,
      started_at TEXT NOT NULL,
      progress TEXT,
      problems TEXT NOT NULL,
      error TEXT
    )
  `;
  yield* sql`
    INSERT INTO app_jobs (id, task, state, started_at, progress, problems, error)
    SELECT
      lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4'
        || substr(lower(hex(randomblob(2))), 2) || '-'
        || substr('89ab', 1 + (abs(random()) % 4), 1)
        || substr(lower(hex(randomblob(2))), 2) || '-'
        || lower(hex(randomblob(6))),
      json_object('type', 'clean_up_worktrees', 'sessionId', session_id, 'force', json('false')),
      CASE json_extract(cleanup, '$.state') WHEN 'failed' THEN 'failed' ELSE 'running' END,
      strftime('%Y-%m-%dT%H:%M:%fZ', 'now'),
      NULL,
      coalesce(json_extract(cleanup, '$.problems'), '[]'),
      NULL
    FROM app_session_labels
    WHERE cleanup IS NOT NULL AND archived = 1
  `;
  yield* sql`ALTER TABLE app_session_labels DROP COLUMN cleanup`;
});
