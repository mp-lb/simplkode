import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** The tags pinned to the front of the tag filter, in order (one row; see src/app). */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE app_pinned_tags (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      tags_json TEXT NOT NULL
    )
  `;
});
