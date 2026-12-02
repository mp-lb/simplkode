import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Repo ids are UUIDs, so sessions can link to them: any repo saved with
 * another kind of id gets a new UUID. Nothing linked to repos before this.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const rows = yield* sql<{ readonly id: string }>`SELECT id FROM app_repos`;
  for (const { id } of rows) {
    if (uuid.test(id)) continue;
    yield* sql`UPDATE app_repos SET id = ${crypto.randomUUID()} WHERE id = ${id}`;
  }
});
