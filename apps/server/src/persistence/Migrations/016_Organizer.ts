import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * The organizer's progress on each session (see src/app/organizer), and when
 * it started: sessions created before then are left as they are.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_organizer (
      session_id TEXT PRIMARY KEY,
      done INTEGER NOT NULL DEFAULT 0,
      first_title TEXT NOT NULL,
      prompts_seen INTEGER NOT NULL DEFAULT 0
    )
  `;
  yield* sql`
    CREATE TABLE app_organizer_start (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      started_at TEXT NOT NULL
    )
  `;
  yield* sql`INSERT INTO app_organizer_start (id, started_at) VALUES (1, ${new Date().toISOString()})`;
});
