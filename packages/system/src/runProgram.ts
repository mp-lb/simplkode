import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import * as Effect from "effect/Effect";
import type { ProgramResult } from "./ProgramResult.ts";
import { SystemError } from "./SystemError.ts";

type Outcome =
  | { readonly ok: true; readonly result: ProgramResult }
  | { readonly ok: false; readonly error: SystemError };

const exec = (
  executable: string,
  args: ReadonlyArray<string>,
  options: RunProgramOptions,
): Promise<Outcome> =>
  new Promise((resolve) => {
    execFile(
      executable,
      [...args],
      {
        cwd: options.cwd,
        timeout: options.timeoutMs ?? 10_000,
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true,
        env: { ...process.env, ...options.env },
      },
      (error, stdout, stderr) => {
        if (!error)
          return resolve({ ok: true, result: { exitCode: 0, stdout, stderr } });
        const code = (error as NodeJS.ErrnoException).code;
        if (code === "ENOENT")
          return resolve({
            ok: false,
            error: new SystemError({
              reason: "not_found",
              message: `${executable} isn't installed, or isn't on your PATH.`,
            }),
          });
        if (error.killed)
          return resolve({
            ok: false,
            error: new SystemError({
              reason: "timed_out",
              message: `${executable} ${args[0] ?? ""} took too long.`,
            }),
          });
        if (typeof code === "number")
          return resolve({
            ok: true,
            result: { exitCode: code, stdout, stderr },
          });
        resolve({
          ok: false,
          error: new SystemError({ reason: "failed", message: error.message }),
        });
      },
    );
  });

export type RunProgramOptions = {
  readonly cwd: string;
  /** Stops the program after this long; 10 seconds by default. */
  readonly timeoutMs?: number;
  /** Added to the environment it inherits. */
  readonly env?: Readonly<Record<string, string>>;
};

/**
 * Runs `executable` with `args` (no shell) in `cwd` and gives how it ended
 * and what it printed. It's the one way the app runs a program of its own
 * (such as `git`) and reads its output; the user's own shell commands go
 * through `runShellCommand`.
 *
 * It finds the program on the PATH the server inherited, which `fixPath`
 * sets to the user's login-shell PATH at startup. A non-zero exit isn't an
 * error: callers decide what it means. It fails as `SystemError` when the
 * program isn't found (`not_found`), runs too long (`timed_out`), or can't
 * be started, say as `cwd` doesn't exist (`failed`).
 */
export const runProgram = (
  executable: string,
  args: ReadonlyArray<string>,
  options: RunProgramOptions,
) =>
  Effect.flatMap(
    Effect.promise(async (): Promise<Outcome> => {
      // A missing folder fails as ENOENT too, so it'd look like a missing program.
      const folder = await stat(options.cwd).catch(() => null);
      if (!folder?.isDirectory())
        return {
          ok: false,
          error: new SystemError({
            reason: "failed",
            message: `The folder ${options.cwd} doesn't exist.`,
          }),
        };
      return exec(executable, args, options);
    }),
    (outcome) =>
      outcome.ok ? Effect.succeed(outcome.result) : Effect.fail(outcome.error),
  );
