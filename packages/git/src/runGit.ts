import { execFile } from "node:child_process";
import * as Effect from "effect/Effect";
import { GitError } from "./GitError.ts";

type Outcome =
  | { readonly ok: true; readonly stdout: string }
  | { readonly ok: false; readonly error: GitError };

const exec = (
  args: ReadonlyArray<string>,
  cwd: string,
  timeoutMs: number,
): Promise<Outcome> =>
  new Promise((resolve) => {
    execFile(
      "git",
      [...args],
      // Never wait on a prompt (say, for credentials): fail instead.
      {
        cwd,
        timeout: timeoutMs,
        windowsHide: true,
        env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
      },
      (error, stdout, stderr) => {
        if (!error) return resolve({ ok: true, stdout });
        if ((error as NodeJS.ErrnoException).code === "ENOENT")
          return resolve({
            ok: false,
            error: new GitError({
              reason: "not_installed",
              message: "Git isn't installed, or isn't on your PATH.",
              exitCode: null,
            }),
          });
        if (error.killed)
          return resolve({
            ok: false,
            error: new GitError({
              reason: "timed_out",
              message: `git ${args[0] ?? ""} took too long.`,
              exitCode: null,
            }),
          });
        resolve({
          ok: false,
          error: new GitError({
            reason: "failed",
            message: stderr.trim() || error.message,
            exitCode: typeof error.code === "number" ? error.code : null,
          }),
        });
      },
    );
  });

/**
 * Runs `git <args>` in `cwd` and gives its output. It uses whichever `git`
 * the PATH it inherited finds (Homebrew's, the system's, Git for Windows),
 * and never installs one: a missing Git fails as `not_installed`.
 */
export const runGit = (
  args: ReadonlyArray<string>,
  options: { readonly cwd: string; readonly timeoutMs?: number },
) =>
  Effect.flatMap(
    Effect.promise(() => exec(args, options.cwd, options.timeoutMs ?? 10_000)),
    (outcome) =>
      outcome.ok ? Effect.succeed(outcome.stdout) : Effect.fail(outcome.error),
  );
