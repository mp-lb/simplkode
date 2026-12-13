import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** Locks agents take so only one changes something at a time, each with its holder and queue (see src/app/locks). */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_locks (
      name TEXT PRIMARY KEY,
      lock_json TEXT NOT NULL
    )
  `;
});
