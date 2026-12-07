import { SessionId } from "@mp-lb/simplkode-sessions";
import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";

/**
 * Which repos a git call works on: some of a session's repos (in the folder
 * the session uses, its worktree or the repo's checkout), or every repo's
 * own checkout.
 */
export const GitTarget = Schema.Union([
  Schema.TaggedStruct("session", {
    sessionId: SessionId,
    repoIds: Schema.Array(RepoId),
  }),
  Schema.TaggedStruct("all", {
    repoIds: Schema.optional(Schema.Array(RepoId)),
  }),
]);
export type GitTarget = typeof GitTarget.Type;
