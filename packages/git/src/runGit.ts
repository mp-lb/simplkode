import { runProgram } from "@mp-lb/simplcode-system";
import * as Effect from "effect/Effect";
import { GitError } from "./GitError.ts";

/**
 * Runs `git <args>` in `cwd` and gives its output. It runs through the
 * system package's `runProgram`, so it uses whichever `git` the user's PATH
 * finds (Homebrew's, the system's, Git for Windows), and never installs one:
 * a missing Git fails as `not_installed`. It never waits on a prompt (say,
 * for credentials): it fails instead.
 */
export const runGit = (
  args: ReadonlyArray<string>,
  options: { readonly cwd: string; readonly timeoutMs?: number },
) =>
  runProgram("git", args, {
    cwd: options.cwd,
    timeoutMs: options.timeoutMs ?? 10_000,
    env: { GIT_TERMINAL_PROMPT: "0" },
  }).pipe(
    Effect.mapError(
      (error) =>
        new GitError({
          reason:
            error.reason === "not_found"
              ? "not_installed"
              : error.reason === "timed_out"
                ? "timed_out"
                : "failed",
          message:
            error.reason === "not_found"
              ? "Git isn't installed, or isn't on your PATH."
              : error.message,
          exitCode: null,
        }),
    ),
    Effect.flatMap(({ exitCode, stdout, stderr }) =>
      exitCode === 0
        ? Effect.succeed(stdout)
        : Effect.fail(
            new GitError({
              reason: "failed",
              message:
                stderr.trim() || stdout.trim() || `git exited ${exitCode}.`,
              exitCode,
            }),
          ),
    ),
  );
