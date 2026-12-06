import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** A one-sentence description of each repo, for preparation to pick repos by. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_repos ADD COLUMN description TEXT NOT NULL DEFAULT ''`;
});
