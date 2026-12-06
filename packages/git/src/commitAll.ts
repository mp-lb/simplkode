import * as Effect from "effect/Effect";
import type { CommitOutcome } from "./CommitOutcome.ts";
import { isDirty } from "./isDirty.ts";
import { runGit } from "./runGit.ts";

/**
 * Commits every change in the checkout at `folder`, untracked files
 * included, with `message`: VS Code's "Commit all", with no staging step.
 */
export const commitAll = (folder: string, message: string) =>
  Effect.gen(function* () {
    if (!(yield* isDirty(folder)))
      return {
        status: "nothing_to_commit",
        message: "No changes to commit.",
      } satisfies CommitOutcome;

    yield* runGit(["add", "--all"], { cwd: folder });

    const stdout = yield* runGit(["commit", "--message", message], {
      cwd: folder,
      // Hooks (such as lint-staged) can take a while.
      timeoutMs: 120_000,
    });

    return {
      status: "committed",
      message: stdout.trim().split("\n")[0] ?? "Committed.",
    } satisfies CommitOutcome;
  });
