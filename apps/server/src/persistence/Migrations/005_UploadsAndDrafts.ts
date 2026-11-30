import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Prepared uploads, so an attachment outlives a restart until a prompt sends
 * it (the sessions interface), and the app's drafts (see src/app).
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE session_uploads (
      attachment_id TEXT PRIMARY KEY,
      attachment_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `;
  yield* sql`
    CREATE TABLE app_drafts (
      id TEXT PRIMARY KEY,
      session_id TEXT,
      title TEXT,
      text TEXT NOT NULL,
      attachments_json TEXT NOT NULL,
      model_json TEXT,
      access TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `;
});
