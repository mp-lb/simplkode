import type { Repo, RepoId } from "@mp-lb/simplcode-app";
import type { RepoSetup } from "./RepoSetup.ts";

/**
 * The steps getting `repoIds` ready takes, in order: with `worktrees`, a
 * worktree of each repo, and its setup command run there if it has one.
 * A repo listed twice is planned once. Null if a repo no longer exists.
 */
export const planSetup = (input: {
  readonly repos: ReadonlyArray<Repo>;
  readonly repoIds: ReadonlyArray<RepoId>;
  readonly worktrees: boolean;
}): ReadonlyArray<RepoSetup> | null => {
  const plan: Array<RepoSetup> = [];

  for (const id of new Set(input.repoIds)) {
    const repo = input.repos.find((r) => r.id === id);
    if (!repo) return null;
    const command = repo.setupCommand.trim();
    plan.push({
      repo,
      worktree: input.worktrees
        ? {
            id: `worktree:${id}`,
            label: `Create a worktree of ${repo.slug}`,
            command: null,
          }
        : null,
      setup:
        input.worktrees && command !== ""
          ? {
              id: `setup:${id}`,
              label: `Set up ${repo.slug}`,
              command,
            }
          : null,
    });
  }

  return plan;
};
