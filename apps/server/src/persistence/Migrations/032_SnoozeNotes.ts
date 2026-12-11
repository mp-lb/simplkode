import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** The user's note to themselves for when a session's snooze ends (see src/app). */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN snooze_note TEXT NOT NULL DEFAULT ''`;
});
