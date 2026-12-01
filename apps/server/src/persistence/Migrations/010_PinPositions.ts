import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/** Where each pinned session sits among the pinned; existing pins keep the order they were pinned in. */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_session_labels ADD COLUMN pin_position REAL`;
  yield* sql`
    UPDATE app_session_labels
    SET pin_position = (
      SELECT COUNT(*) FROM app_session_labels other
      WHERE other.pinned_at IS NOT NULL
        AND other.pinned_at <= app_session_labels.pinned_at
    )
    WHERE pinned_at IS NOT NULL
  `;
});
