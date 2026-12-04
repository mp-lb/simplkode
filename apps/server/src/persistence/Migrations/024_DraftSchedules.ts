import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Scheduled drafts: a draft's schedule, and when it was last launched, so
 * it comes due again at its schedule's next time after that (see src/app).
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN schedule_json TEXT`;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN last_launched_at TEXT`;
});
