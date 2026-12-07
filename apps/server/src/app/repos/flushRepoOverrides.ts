import { RepoError, withoutInherited, type RepoId } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { flushRepoConfig } from "./flushRepoConfig.ts";
import type { ReposStore } from "./makeRepos.ts";

/**
 * Writes repo `id`'s settings to its `.simplkode/config.yaml` (see
 * `flushRepoConfig`), then clears its app overrides: the file holds them
 * now, so later edits to it take effect.
 */
export const flushRepoOverrides = (repos: ReposStore, id: RepoId) =>
  Effect.gen(function* () {
    const repo = (yield* repos.get).find((r) => r.id === id);
    if (!repo)
      return yield* new RepoError({
        reason: "not_found",
        message: "That repo no longer exists.",
      });
    yield* flushRepoConfig(repo);
    yield* repos.update(id, withoutInherited(repo, []));
  });
