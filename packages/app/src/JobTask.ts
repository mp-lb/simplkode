import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";
import { SessionRepo } from "./SessionRepo.ts";

/**
 * What a background job does:
 * - `clean_up_worktrees`: removes an archived session's worktrees; with
 *   `force`, ones with changes too;
 * - `clean_up_draft_worktrees`: the same for worktrees a deleted draft
 *   held (or ones a draft's launch no longer uses), which it carries
 *   itself, with the draft's `title` to go by, since the draft is gone;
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
    type: Schema.Literal("clean_up_draft_worktrees"),
    draftId: Schema.String,
    title: Schema.String,
    worktrees: Schema.Array(SessionRepo),
    force: Schema.Boolean,
  }),
  Schema.Struct({
    type: Schema.Literal("delete_archived_chats"),
    sessionIds: Schema.Array(SessionId),
  }),
]);
export type JobTask = typeof JobTask.Type;
