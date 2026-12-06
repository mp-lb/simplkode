import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** An emoji shown beside each repo's slug; empty for none. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_repos ADD COLUMN emoji TEXT NOT NULL DEFAULT ''`;
});
