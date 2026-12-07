import type { SessionId } from "@mp-lb/simplkode-sessions";
import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * Where imported sessions came from, in `app_session_imports`: a source names
 * the chat imported, such as `t3:<thread id>`.
 */
export const makeSessionImports = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;

  return {
    /** Every source imported so far. */
    sources: sql<{ readonly source: string }>`
      SELECT DISTINCT source FROM app_session_imports
    `.pipe(
      Effect.map((rows) => new Set(rows.map((row) => row.source))),
      Effect.orDie,
    ),
    /** Whether a session was imported. */
    isImported: (id: SessionId) =>
      sql<{ readonly found: number }>`
        SELECT 1 AS found FROM app_session_imports WHERE session_id = ${id}
      `.pipe(
        Effect.map((rows) => rows.length > 0),
        Effect.orDie,
      ),
    /** Records `id` as imported from `source`; returns the earlier imports of it. */
    record: (id: SessionId, source: string) =>
      sql
        .withTransaction(
          Effect.gen(function* () {
            const earlier = yield* sql<{ readonly sessionId: string }>`
            SELECT session_id AS "sessionId" FROM app_session_imports
            WHERE source = ${source} AND session_id != ${id}
          `;
            yield* sql`
            INSERT INTO app_session_imports (session_id, source, imported_at)
            VALUES (${id}, ${source}, ${new Date().toISOString()})
            ON CONFLICT (session_id) DO UPDATE SET source = excluded.source
          `;
            return earlier.map((row) => row.sessionId as SessionId);
          }),
        )
        .pipe(Effect.orDie),
  };
});

export type SessionImportsStore = Effect.Success<typeof makeSessionImports>;
