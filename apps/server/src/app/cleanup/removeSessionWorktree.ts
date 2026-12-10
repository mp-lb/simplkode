import type { CleanupProblem, Repo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { removeRepoWorktree } from "../worktrees/removeRepoWorktree.ts";

/**
 * Removes one of an archived session's or deleted draft's worktrees, keeping its branch, and
 * gives what stopped it, if anything. One that's already gone, isn't the
 * app's, or whose repo was deleted is left as it is: there's nothing for
 * the cleanup to do. One with changes stays unless `force`.
 */
export const removeSessionWorktree = (
  repo: Repo | undefined,
  path: string,
  force: boolean,
  worktreesFolder: string,
): Effect.Effect<ReadonlyArray<CleanupProblem>> =>
  repo === undefined
    ? Effect.succeed([])
    : removeRepoWorktree(repo, path, force, worktreesFolder).pipe(
        Effect.as([]),
        Effect.catch((error) =>
          Effect.succeed(
            error.reason === "dirty" ||
              error.reason === "locked" ||
              error.reason === "failed"
              ? [
                  {
                    repoId: repo.id,
                    path,
                    reason: error.reason,
                    message: error.message,
                  },
                ]
              : [],
          ),
        ),
      );
