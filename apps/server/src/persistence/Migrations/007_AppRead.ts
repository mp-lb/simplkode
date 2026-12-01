import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * When the user last read each session (see src/app), so a reply since
 * shows it as unread. Every session there is now counts as read, so turning
 * this on doesn't mark everything unread.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN read_at TEXT`;
  const now = new Date().toISOString();
  yield* sql`
    INSERT INTO app_session_labels (session_id, read_at)
    SELECT thread_id, ${now} FROM projection_threads WHERE true
    ON CONFLICT (session_id) DO UPDATE SET read_at = excluded.read_at
  `;
});
