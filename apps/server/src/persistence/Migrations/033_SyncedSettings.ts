import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** When each setting synced across the fleet last changed here (see src/app). */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_synced_settings (
      name TEXT PRIMARY KEY,
      changed_at INTEGER NOT NULL
    )
  `;
});
