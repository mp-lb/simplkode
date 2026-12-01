import * as Effect from "effect/Effect";
import { runGit } from "./runGit.ts";

/**
 * Whether the checkout or worktree at `folder` has changes that removing it
 * would lose: modified, staged or untracked files. Ignored files (such as
 * `node_modules`) don't count, as with `git worktree remove`.
 */
export const isDirty = (folder: string) =>
  runGit(["status", "--porcelain", "--ignore-submodules=none"], {
    cwd: folder,
  }).pipe(Effect.map((stdout) => stdout.trim() !== ""));
