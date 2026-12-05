import * as Schema from "effect/Schema";
import { RepoId } from "./RepoId.ts";
import { ZapperLink } from "./ZapperLink.ts";
import { ZapperService } from "./ZapperService.ts";
import { ZapperTask } from "./ZapperTask.ts";

/** Zapper status, links and tasks for one of a session's repos that has a zap file. */
export const ZapperRepoOverview = Schema.Struct({
  repoId: RepoId,
  slug: Schema.String,
  worktree: Schema.Boolean,
  services: Schema.Array(ZapperService),
  links: Schema.Array(ZapperLink),
  tasks: Schema.Array(ZapperTask),
  error: Schema.NullOr(Schema.String),
});
export type ZapperRepoOverview = typeof ZapperRepoOverview.Type;
