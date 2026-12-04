import * as Effect from "effect/Effect";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Stream from "effect/Stream";
import type { CommandEvent } from "./CommandEvent.ts";

// Gives a command that ignores SIGTERM a moment before it's killed outright.
const FORCE_KILL_AFTER = "2 seconds";

const failed = (message: string): CommandEvent => ({ _tag: "failed", message });

const describe = (cause: unknown) =>
  cause instanceof Error ? cause.message : String(cause);

/**
 * Runs `script`, shell text the user wrote (such as `pnpm install`), in
 * `cwd`, and streams its output as it comes, then how it ended.
 *
 * It's the one way the app runs the user's own commands. It goes through
 * the server's process spawner, so it gets what that handles once for every
 * OS: the user's login-shell PATH (loaded at startup by `fixPath`), the
 * platform's shell (`/bin/sh`, or `cmd.exe` on Windows), and killing the
 * command's whole process tree when the stream is interrupted. Stdin is
 * closed, so a command that asks for input ends instead of waiting.
 *
 * The stream never fails. Output is a bonus: if it can't be read, the
 * stream goes on to the exit code without it.
 */
export const runShellCommand = (
  script: string,
  cwd: string,
): Stream.Stream<
  CommandEvent,
  never,
  ChildProcessSpawner.ChildProcessSpawner
> =>
  Stream.unwrap(
    Effect.gen(function* () {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;

      const child = yield* spawner.spawn(
        ChildProcess.make(script, {
          cwd,
          shell: true,
          stdin: "ignore",
          forceKillAfter: FORCE_KILL_AFTER,
        }),
      );

      const output = child.all.pipe(
        Stream.decodeText(),
        Stream.map((text): CommandEvent => ({ _tag: "output", text })),
        Stream.catchCause((cause) =>
          Stream.fromEffect(
            Effect.logWarning("Could not read a command's output", { cause }),
          ).pipe(Stream.drain),
        ),
      );

      const end = Stream.fromEffect(
        child.exitCode.pipe(
          Effect.map((code): CommandEvent => ({ _tag: "exited", code })),
          Effect.catch((cause) =>
            Effect.succeed(
              failed(`Couldn't tell how the command ended: ${describe(cause)}`),
            ),
          ),
        ),
      );

      return Stream.concat(output, end);
    }).pipe(
      Effect.catch((cause) =>
        Effect.succeed(
          Stream.succeed(
            failed(`Couldn't run the command: ${describe(cause)}`),
          ),
        ),
      ),
    ),
  );
