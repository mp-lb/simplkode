import type { SessionRepo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { findRepoWorktree } from "../worktrees/findRepoWorktree.ts";
import type { MadeWorktree } from "./MadeWorktree.ts";
import type { RepoSetup } from "./RepoSetup.ts";

/**
 * Sorts the worktrees a draft holds from earlier launches: the ones this
 * launch can reuse (a repo it gives a worktree, which is still there on a
 * branch), and the unused rest, to clean up.
 */
export const findReusableWorktrees = (input: {
  readonly plan: ReadonlyArray<RepoSetup>;
  readonly held: ReadonlyArray<SessionRepo>;
  readonly worktreesFolder: string;
}) =>
  Effect.gen(function* () {
    const reused: Array<MadeWorktree> = [];
    const unused: Array<SessionRepo> = [];

    for (const held of input.held) {
      const path = held.worktree;
      if (path === null) continue;
      const repo = input.plan.find(
        (setup) => setup.worktree !== null && setup.repo.id === held.id,
      )?.repo;
      const found = repo
        ? yield* findRepoWorktree(repo, path, input.worktreesFolder).pipe(
            Effect.option,
          )
        : undefined;
      const worktree = found?._tag === "Some" ? found.value : null;

      if (repo && worktree?.branch && worktree.state !== "missing")
        reused.push({ repo, path, branch: worktree.branch });
      else unused.push(held);
    }

    return { reused, unused };
  });
