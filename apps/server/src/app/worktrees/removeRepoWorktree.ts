import { rmdir } from "node:fs/promises";
import { dirname } from "node:path";
import { WorktreeError, type Repo } from "@mp-lb/simplkode-app";
import { removeWorktree } from "@mp-lb/simplkode-git";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { findRepoWorktree } from "./findRepoWorktree.ts";
import { isInside } from "./isInside.ts";
import { resolveFolder } from "./resolveFolder.ts";
import { gitFailure } from "./gitFailure.ts";

/**
 * Removes `repo`'s worktree at `path`, keeping its branch, then the folder
 * it was in if that's left empty. Nothing here depends on the repo's
 * current slug: Git lists the worktree by the path it was made at. Only worktrees in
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
        message: `${path} isn't in the worktrees folder, so simplkode leaves it be.`,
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
    // The folder it was in, named after the repo's slug when it was made
    // (whatever the slug is now), goes once it's empty; never the worktrees
    // folder itself.
    const parent = dirname(path);
    if (isInside(yield* resolveFolder(worktreesFolder), parent))
      yield* Effect.promise(() => rmdir(parent).catch(() => undefined));
  });
