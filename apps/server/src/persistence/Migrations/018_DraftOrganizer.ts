import * as Effect from "effect/Effect";
import * as SqlClient from "effect/sql/SqlClient";

/**
 * The organizer moves to the new-chat page: each draft records which of
 * its label, tags, repos and worktrees the user has set (existing drafts: whatever
 * they already have), and the background organizer's tables go.
 */
export default Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  yield* sql`ALTER TABLE app_drafts ADD COLUMN user_set_json TEXT NOT NULL DEFAULT '[]'`;
  yield* sql`
    UPDATE app_drafts SET user_set_json = (
      SELECT json_group_array(field) FROM (
        SELECT 'label' AS field WHERE app_drafts.title IS NOT NULL
        UNION ALL SELECT 'tags' WHERE app_drafts.tags_json <> '[]'
        UNION ALL SELECT 'repos' WHERE app_drafts.repo_ids_json <> '[]'
        UNION ALL SELECT 'worktrees' WHERE app_drafts.worktrees = 1
      )
    )
  `;
  yield* sql`DROP TABLE app_organizer`;
  yield* sql`DROP TABLE app_organizer_start`;
});
