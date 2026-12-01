import { stat } from "node:fs/promises";
import type { Worktree } from "@mp-lb/simplcode-app";
import { isDirty, type GitWorktree } from "@mp-lb/simplcode-git";
import * as Effect from "effect/Effect";
import { isInside } from "./isInside.ts";

/**
 * A worktree Git lists, with its state and whether it's in the worktrees
 * folder `root`. One whose status can't be read counts as dirty, so it
 * isn't removed by mistake.
 */
export const inspectWorktree = (worktree: GitWorktree, root: string) =>
  Effect.gen(function* () {
    const exists = yield* Effect.promise(() =>
      stat(worktree.path).then(
        (s) => s.isDirectory(),
        () => false,
      ),
    );
    const state: Worktree["state"] = worktree.locked
      ? "locked"
      : worktree.prunable || !exists
        ? "missing"
        : (yield* isDirty(worktree.path).pipe(Effect.orElseSucceed(() => true)))
          ? "dirty"
          : "clean";

    return {
      path: worktree.path,
      branch: worktree.branch,
      state,
      managed: isInside(root, worktree.path),
    } satisfies Worktree;
  });
