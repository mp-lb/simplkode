import { rmdir } from "node:fs/promises";
import { dirname } from "node:path";
import { WorktreeError, type Repo } from "@mp-lb/simplcode-app";
import { removeWorktree } from "@mp-lb/simplcode-git";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { findRepoWorktree } from "./findRepoWorktree.ts";
import { gitFailure } from "./gitFailure.ts";

/**
 * Removes `repo`'s worktree at `path`, keeping its branch, then its repo's
 * folder in the worktrees folder if that's left empty. Only worktrees in
 * the worktrees folder are removed; a locked one never is, and one with
 * changes only with `force`. Git checks again as it removes.
 */
export const removeRepoWorktree = (
  repo: Repo,
  path: string,
  force: boolean,
  worktreesFolder: string,
) =>
  Effect.gen(function* () {
    const worktree = yield* findRepoWorktree(repo, path, worktreesFolder);
    if (!worktree.managed)
      return yield* new WorktreeError({
        reason: "not_managed",
        message: `${path} isn't in the worktrees folder, so Simplcode leaves it be.`,
      });
    if (worktree.state === "locked")
      return yield* new WorktreeError({
        reason: "locked",
        message: `${path} is locked. Unlock it with git worktree unlock first.`,
      });
    if (worktree.state === "dirty" && !force)
      return yield* new WorktreeError({
        reason: "dirty",
        message: `${path} has uncommitted or untracked changes.`,
      });

    yield* removeWorktree(expandHome(repo.localPath), path, force).pipe(
      Effect.mapError(gitFailure),
    );
    yield* Effect.promise(() => rmdir(dirname(path)).catch(() => undefined));
  });
