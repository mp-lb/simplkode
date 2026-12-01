import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { WorktreeError, type Repo } from "@mp-lb/simplcode-app";
import { addWorktree } from "@mp-lb/simplcode-git";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { gitFailure } from "./gitFailure.ts";
import { listRepoWorktrees } from "./listRepoWorktrees.ts";
import { resolveFolder } from "./resolveFolder.ts";

/**
 * Adds a worktree of `repo` at `<worktreesFolder>/<repo slug>/<name>`, on a
 * new branch `name` from what the repo has checked out, making the folders
 * it needs. Fails if that folder or branch already exists.
 */
export const createRepoWorktree = (
  repo: Repo,
  name: string,
  worktreesFolder: string,
) =>
  Effect.gen(function* () {
    const parent = join(yield* resolveFolder(worktreesFolder), repo.slug);
    yield* Effect.promise(() => mkdir(parent, { recursive: true }));
    // Resolved again now that it exists, so the path matches what Git lists.
    const path = join(yield* resolveFolder(parent), name);

    const taken = yield* Effect.promise(() =>
      stat(path).then(
        () => true,
        () => false,
      ),
    );
    if (taken)
      return yield* new WorktreeError({
        reason: "exists",
        message: `${path} already exists.`,
      });

    yield* addWorktree(expandHome(repo.localPath), path, name).pipe(
      Effect.mapError(gitFailure),
    );

    const created = (yield* listRepoWorktrees(repo, worktreesFolder)).find(
      (worktree) => worktree.path === path,
    );
    if (!created)
      return yield* new WorktreeError({
        reason: "failed",
        message: `Git added ${path}, but doesn't list it.`,
      });
    return created;
  });
