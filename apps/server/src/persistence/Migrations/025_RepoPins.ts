import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** Whether the user pinned each repo to the front of the repo list. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_repos ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0`;
});
