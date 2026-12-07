import { WorktreeError, type Repo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { listRepoWorktrees } from "./listRepoWorktrees.ts";

/** The worktree of `repo` at `path`, as Git lists it, or a `not_found` error. */
export const findRepoWorktree = (
  repo: Repo,
  path: string,
  worktreesFolder: string,
) =>
  Effect.gen(function* () {
    const worktree = (yield* listRepoWorktrees(repo, worktreesFolder)).find(
      (w) => w.path === path,
    );
    if (!worktree)
      return yield* new WorktreeError({
        reason: "not_found",
        message: `${repo.slug} has no worktree at ${path}.`,
      });
    return worktree;
  });
