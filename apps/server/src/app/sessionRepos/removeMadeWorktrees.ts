import { deleteBranch } from "@mp-lb/simplcode-git";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { removeRepoWorktree } from "../worktrees/removeRepoWorktree.ts";
import type { MadeWorktree } from "./MadeWorktree.ts";

/**
 * Removes worktrees a setup made, and their branches, so a setup that
 * doesn't finish leaves nothing behind. A setup command may have changed
 * them, so they go even with changes. Failures are logged, not raised:
 * the worktree then still shows in its repo's worktrees.
 */
export const removeMadeWorktrees = (
  made: ReadonlyArray<MadeWorktree>,
  worktreesFolder: string,
) =>
  Effect.forEach(
    made,
    ({ repo, path, branch }) =>
      removeRepoWorktree(repo, path, true, worktreesFolder).pipe(
        Effect.andThen(deleteBranch(expandHome(repo.localPath), branch)),
        Effect.catch((cause) =>
          Effect.logWarning("Could not clean up a setup's worktree", { path, cause }),
        ),
      ),
    { discard: true },
  );
