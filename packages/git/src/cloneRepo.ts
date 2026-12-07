import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as Effect from "effect/Effect";
import { GitError } from "./GitError.ts";
import { runGit } from "./runGit.ts";

/**
 * Clones `url` into `folder`, making its parent folders first. Git refuses
 * a folder that already exists and isn't empty. It never prompts for
 * credentials: it relies on what the user's Git already has (such as a
 * credential helper), and fails otherwise. Big repos get ten minutes.
 */
export const cloneRepo = (url: string, folder: string) =>
  Effect.gen(function* () {
    const parent = dirname(folder);
    yield* Effect.sync(() => mkdirSync(parent, { recursive: true }));
    yield* runGit(["clone", "--", url, folder], {
      cwd: parent,
      timeoutMs: 600_000,
    }).pipe(
      // Git's progress line says nothing about why it failed.
      Effect.mapError(
        (error) =>
          new GitError({
            ...error,
            message: error.message.replace(/^Cloning into .*\n/, "").trim(),
          }),
      ),
    );
  });
