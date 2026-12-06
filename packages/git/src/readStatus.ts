import * as Effect from "effect/Effect";
import type { GitCommit, GitStatus } from "./GitStatus.ts";
import { parseStatus } from "./parseStatus.ts";
import { runGit } from "./runGit.ts";

const SEPARATOR = "\u001f";

const RECENT_COMMITS = 3;

// No commits before the first one, so a failure here isn't one.
const readRecentCommits = (folder: string) =>
  runGit(
    [
      "log",
      `--max-count=${RECENT_COMMITS}`,
      `--format=%h${SEPARATOR}%s${SEPARATOR}%cr`,
    ],
    { cwd: folder },
  ).pipe(
    Effect.map((stdout) =>
      stdout
        .split("\n")
        .filter(Boolean)
        .map((line): GitCommit => {
          const [hash = "", subject = "", when = ""] = line.split(SEPARATOR);
          return { hash, subject, when };
        }),
    ),
    Effect.orElseSucceed((): ReadonlyArray<GitCommit> => []),
  );

/** The checkout at `folder`: its branch, upstream, ahead and behind, changed files and last few commits. */
export const readStatus = (folder: string) =>
  Effect.gen(function* () {
    const stdout = yield* runGit(
      ["status", "--porcelain=v2", "--branch", "--untracked-files=all"],
      { cwd: folder },
    );

    const recentCommits = yield* readRecentCommits(folder);
    return { ...parseStatus(stdout), recentCommits } satisfies GitStatus;
  });
