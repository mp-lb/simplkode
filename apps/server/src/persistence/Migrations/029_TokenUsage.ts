import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * The token usage ledger (see src/sessions/usage): one row per provider turn
 * that reported usage, kept when its chat is deleted, and how far through
 * the event log it has read.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`
    CREATE TABLE token_usage_turns (
      provider_turn_id TEXT PRIMARY KEY,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      completed_at TEXT NOT NULL,
      input_tokens INTEGER NOT NULL,
      cached_input_tokens INTEGER NOT NULL,
      output_tokens INTEGER NOT NULL
    )
  `;
  yield* sql`
    CREATE INDEX token_usage_turns_completed_at ON token_usage_turns (completed_at)
  `;
  yield* sql`
    CREATE TABLE token_usage_cursor (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      sequence INTEGER NOT NULL
    )
  `;
});
