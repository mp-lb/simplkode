import * as Effect from "effect/Effect";
import type { GitStatus } from "./GitStatus.ts";
import { parseStatus } from "./parseStatus.ts";
import { runGit } from "./runGit.ts";

const SEPARATOR = "\u001f";

// No last commit before the first one, so a failure here isn't one.
const readLastCommit = (folder: string) =>
  runGit(["log", "-1", `--format=%h${SEPARATOR}%s${SEPARATOR}%cr`], {
    cwd: folder,
  }).pipe(
    Effect.map((stdout) => {
      const [hash = "", subject = "", when = ""] = stdout
        .trim()
        .split(SEPARATOR);

      return hash ? { hash, subject, when } : null;
    }),
    Effect.orElseSucceed(() => null),
  );

/** The checkout at `folder`: its branch, upstream, ahead and behind, changed files and last commit. */
export const readStatus = (folder: string) =>
  Effect.gen(function* () {
    const stdout = yield* runGit(
      ["status", "--porcelain=v2", "--branch", "--untracked-files=all"],
      { cwd: folder },
    );

    const lastCommit = yield* readLastCommit(folder);
    return { ...parseStatus(stdout), lastCommit } satisfies GitStatus;
  });
