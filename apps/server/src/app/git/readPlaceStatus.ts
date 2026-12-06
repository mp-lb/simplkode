import type { GitRepoStatus } from "@mp-lb/simplcode-app";
import { readStatus } from "@mp-lb/simplcode-git";
import * as Effect from "effect/Effect";
import type { GitPlace } from "./GitPlace.ts";

/** A place's git status; a status that can't be read comes back with its error. */
export const readPlaceStatus = ({
  repo,
  folder,
  worktree,
}: GitPlace): Effect.Effect<GitRepoStatus> => {
  const base = { repoId: repo.id, slug: repo.slug, worktree, folder };

  return readStatus(folder).pipe(
    Effect.map((status) => ({ ...base, ...status, error: null })),
    Effect.catch((error) =>
      Effect.succeed({
        ...base,
        branch: null,
        upstream: null,
        ahead: 0,
        behind: 0,
        changes: [],
        recentCommits: [],
        error: error.message,
      }),
    ),
  );
};
