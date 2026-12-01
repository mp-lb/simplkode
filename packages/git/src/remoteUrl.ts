import * as Effect from "effect/Effect";
import { runGit } from "./runGit.ts";

/** Git's exit code for `remote get-url` when there's no such remote. */
const NO_SUCH_REMOTE = 2;

/**
 * The URL of `folder`'s remote `name` (`origin` by default) as Git sees it,
 * with its config applied, or null when there's no such remote.
 */
export const remoteUrl = (folder: string, name = "origin") =>
  runGit(["remote", "get-url", name], { cwd: folder }).pipe(
    Effect.map((stdout): string | null => stdout.trim() || null),
    Effect.catchIf(
      (error) => error.reason === "failed" && error.exitCode === NO_SUCH_REMOTE,
      () => Effect.succeed(null),
    ),
  );
