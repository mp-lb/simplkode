import { existsSync } from "node:fs";
import type { Repo } from "@mp-lb/simplcode-app";
import { expandHome } from "./expandHome.ts";
import { repoTypes } from "./repoTypes.ts";

/**
 * The repos in `repos` that can be cloned but aren't on this machine: their
 * type clones and has a remote, and nothing is at their local path. Sorted
 * by slug.
 */
export const missingRepos = (repos: ReadonlyArray<Repo>): ReadonlyArray<Repo> =>
  repos
    .filter(
      (repo) =>
        repoTypes[repo.type].clone !== undefined &&
        repo.remote !== null &&
        !existsSync(expandHome(repo.localPath)),
    )
    .sort((a, b) => a.slug.toLowerCase().localeCompare(b.slug.toLowerCase()));
