import * as Effect from "effect/Effect";
import { isDirty } from "./isDirty.ts";
import { runGit } from "./runGit.ts";
import type { SyncOutcome } from "./SyncOutcome.ts";

// Pulls and pushes go over the network.
const NETWORK_TIMEOUT_MS = 120_000;

const output = (text: string) => text.trim();

const readUpstream = (folder: string) =>
  runGit(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{upstream}"], {
    cwd: folder,
  }).pipe(
    Effect.map((stdout) => stdout.trim() || null),
    Effect.orElseSucceed(() => null),
  );

const publish = (folder: string, branch: string) =>
  Effect.gen(function* () {
    const remotes = yield* runGit(["remote"], { cwd: folder });
    const remote = remotes.split("\n").map(output).find(Boolean) ?? "origin";
    yield* runGit(["push", "--set-upstream", remote, branch], {
      cwd: folder,
      timeoutMs: NETWORK_TIMEOUT_MS,
    });

    return `Published ${branch} to ${remote}.`;
  });

/**
 * Syncs the checkout at `folder` like VS Code's Sync: with no uncommitted
 * changes, pulls the current branch (fast-forward only) and pushes it. A
 * branch without an upstream is published only when `publish` is true.
 * Git's own failures (such as a pull that can't fast-forward) fail as `GitError`.
 */
export const syncBranch = (
  folder: string,
  options: { readonly publish: boolean },
) =>
  Effect.gen(function* () {
    const result = (
      status: SyncOutcome["status"],
      branch: string | null,
      message: string,
    ): SyncOutcome => ({ status, branch, message });

    if (yield* isDirty(folder))
      return result(
        "dirty",
        null,
        "Has uncommitted changes. Commit them first.",
      );

    const branch = output(
      yield* runGit(["branch", "--show-current"], { cwd: folder }),
    );

    if (!branch) return result("detached", null, "Not on a branch.");

    const upstream = yield* readUpstream(folder);

    if (!upstream) {
      if (!options.publish)
        return result(
          "needs_publish",
          branch,
          `${branch} has no upstream yet.`,
        );
      return result("published", branch, yield* publish(folder, branch));
    }

    yield* runGit(["pull", "--ff-only"], {
      cwd: folder,
      timeoutMs: NETWORK_TIMEOUT_MS,
    });

    yield* runGit(["push"], { cwd: folder, timeoutMs: NETWORK_TIMEOUT_MS });
    return result(
      "synced",
      branch,
      `Pulled and pushed ${branch} (${upstream}).`,
    );
  });
