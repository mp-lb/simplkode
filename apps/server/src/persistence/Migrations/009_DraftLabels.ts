import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** Tags, notes and a pin on a draft of a new chat, for the chat it starts (see src/app). */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN tags_json TEXT NOT NULL DEFAULT '[]'`;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN notes TEXT NOT NULL DEFAULT ''`;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0`;
});
