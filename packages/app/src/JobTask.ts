import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";

/**
 * What a background job does:
 * - `clean_up_worktrees`: removes an archived session's worktrees; with
 *   `force`, ones with changes too;
 * - `delete_archived_chats`: deletes the archived chats in `sessionIds`,
 *   the ones that were archived (and not cleaning up) when it started.
 */
export const JobTask = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("clean_up_worktrees"),
    sessionId: SessionId,
    force: Schema.Boolean,
  }),
  Schema.Struct({
    type: Schema.Literal("delete_archived_chats"),
    sessionIds: Schema.Array(SessionId),
  }),
]);
export type JobTask = typeof JobTask.Type;
