import type { Repo } from "@mp-lb/simplkode-app";
import { listWorktrees } from "@mp-lb/simplkode-git";
import * as Effect from "effect/Effect";
import { expandHome } from "../repos/expandHome.ts";
import { gitFailure } from "./gitFailure.ts";
import { inspectWorktree } from "./inspectWorktree.ts";
import { resolveFolder } from "./resolveFolder.ts";

/** Every linked worktree of `repo`, each marked managed when it's in `worktreesFolder`. */
export const listRepoWorktrees = (repo: Repo, worktreesFolder: string) =>
  Effect.gen(function* () {
    const root = yield* resolveFolder(worktreesFolder);
    const worktrees = yield* listWorktrees(expandHome(repo.localPath)).pipe(
      Effect.mapError(gitFailure),
    );
    return yield* Effect.forEach(
      worktrees,
      (worktree) => inspectWorktree(worktree, root),
      { concurrency: 4 },
    );
  });
