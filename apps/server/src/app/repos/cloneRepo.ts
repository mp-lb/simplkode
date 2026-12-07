import { existsSync } from "node:fs";
import { RepoError, type RepoId } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { expandHome } from "./expandHome.ts";
import type { ReposStore } from "./makeRepos.ts";
import { repoTypes } from "./repoTypes.ts";

const cloneFailed = (message: string) =>
  new RepoError({ reason: "clone_failed", message });

/**
 * Clones repo `id` into its local path through its type. Refuses when its
 * type has nothing to clone or something is already at that path.
 */
export const cloneRepo = (
  repos: ReposStore,
  id: RepoId,
): Effect.Effect<void, RepoError> =>
  Effect.gen(function* () {
    const repo = (yield* repos.get).find((r) => r.id === id);
    if (!repo)
      return yield* new RepoError({
        reason: "not_found",
        message: "That repo no longer exists.",
      });
    const clone = repoTypes[repo.type].clone;
    if (!clone || repo.remote === null)
      return yield* cloneFailed(`${repo.slug} has nothing to clone.`);
    const folder = expandHome(repo.localPath);
    if (existsSync(folder))
      return yield* cloneFailed(`${repo.localPath} already exists.`);
    yield* clone(repo.remote, folder).pipe(
      Effect.mapError((error) => cloneFailed(error.message)),
    );
  });
