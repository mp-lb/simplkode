import * as Schema from "effect/Schema";
import { RepoContent } from "./Repo.ts";
import { RepoConfigStatus } from "./RepoConfigStatus.ts";

/**
 * What a folder the user is adding as a repo holds: the repo it would be
 * added as (from its `.simplcode/config.yaml`, else its checkout), or why it
 * can't be, and what its `.simplcode/config.yaml` says.
 */
export const InspectedRepoPath = Schema.Struct({
  /** The repo it would be added as, or null when it can't be. */
  repo: Schema.NullOr(RepoContent),
  /** Why it can't be added as is, or null when it can. */
  problem: Schema.NullOr(Schema.String),
  /** Its `.simplcode/config.yaml`, as read off disk. */
  config: RepoConfigStatus,
});
export type InspectedRepoPath = typeof InspectedRepoPath.Type;
