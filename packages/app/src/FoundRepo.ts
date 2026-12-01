import * as Schema from "effect/Schema";
import { RepoContent } from "./Repo.ts";

/**
 * A folder in the repos folder that isn't one of the user's repos yet:
 * either the repo it would be added as, or why it can't be added (say, it
 * isn't a Git repo, or its origin isn't a GitHub repo).
 */
export const FoundRepo = Schema.Struct({
  /** The folder's name, which becomes the repo's slug. */
  name: Schema.String,
  /** The repo it would be added as, or null when it can't be. */
  repo: Schema.NullOr(RepoContent),
  /** Why it can't be added, or null when it can. */
  problem: Schema.NullOr(Schema.String),
});
export type FoundRepo = typeof FoundRepo.Type;

/** What's in the repos folder that could be added. */
export const FoundRepos = Schema.Struct({
  /** The repos folder as set, such as `~/Work`. */
  folder: Schema.String,
  /** Whether the folder exists; when it doesn't, nothing is found. */
  exists: Schema.Boolean,
  /** Its folders that aren't repos yet, by name. Hidden folders are left out. */
  repos: Schema.Array(FoundRepo),
});
export type FoundRepos = typeof FoundRepos.Type;
