import { basename } from "node:path";
import type { InspectedRepoPath, Repo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { expandHome } from "./expandHome.ts";
import { inspectRepoFolder } from "./inspectRepoFolder.ts";
import { readRepoConfig } from "./readRepoConfig.ts";

/**
 * What the folder at `localPath` (as the user typed it) would be added as,
 * beside `repos`, and what its `.simplkode/config.yaml` says. A folder
 * another repo already uses can't be added again.
 */
export const inspectRepoPath = (
  localPath: string,
  repos: ReadonlyArray<Repo>,
): Effect.Effect<InspectedRepoPath> =>
  Effect.gen(function* () {
    const path = expandHome(localPath.trim());
    const config = yield* readRepoConfig(path);
    const taken = repos.find((repo) => expandHome(repo.localPath) === path);
    if (taken)
      return {
        repo: null,
        problem: `The repo ${taken.slug} already uses this folder.`,
        config,
      };
    const inspected = yield* inspectRepoFolder(
      basename(path),
      path,
      localPath.trim(),
    );
    return { repo: inspected.repo, problem: inspected.problem, config };
  });
