import type { CleanupProblem, Repo, SessionRepo } from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { removeSessionWorktree } from "./removeSessionWorktree.ts";

/**
 * Removes the worktrees among a session's (or draft's) repos, one at a time, and gives
 * the ones that couldn't be removed. Repos in their own checkout are left
 * alone.
 */
export const cleanUpWorktrees = (input: {
  readonly links: ReadonlyArray<SessionRepo>;
  readonly repos: ReadonlyArray<Repo>;
  readonly force: boolean;
  readonly worktreesFolder: string;
}): Effect.Effect<ReadonlyArray<CleanupProblem>> =>
  Effect.forEach(input.links, (link) =>
    link.worktree === null
      ? Effect.succeed([])
      : removeSessionWorktree(
          input.repos.find((repo) => repo.id === link.id),
          link.worktree,
          input.force,
          input.worktreesFolder,
        ),
  ).pipe(Effect.map((problems) => problems.flat()));
