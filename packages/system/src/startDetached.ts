import { spawn } from "node:child_process";
import * as Effect from "effect/Effect";
import { SystemError } from "./SystemError.ts";

/**
 * Starts a program that outlives us (a browser, a terminal window) without
 * waiting for it to end. Fails if it can't be started, such as when it isn't
 * installed.
 */
export const startDetached = (
  executable: string,
  args: ReadonlyArray<string>,
): Effect.Effect<void, SystemError> =>
  Effect.callback<void, SystemError>((resume) => {
    const child = spawn(executable, [...args], {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });

    child.once("error", (error) =>
      resume(
        Effect.fail(
          new SystemError({
            reason:
              (error as NodeJS.ErrnoException).code === "ENOENT"
                ? "not_found"
                : "failed",
            message: `Couldn't start ${executable}: ${error.message}`,
          }),
        ),
      ),
    );

    child.once("spawn", () => {
      child.unref();
      resume(Effect.void);
    });
  });
