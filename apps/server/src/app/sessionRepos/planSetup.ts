import { repoTypeTraits, type Repo, type RepoId } from "@mp-lb/simplcode-app";
import type { RepoSetup } from "./RepoSetup.ts";

/**
 * The steps getting `repoIds` ready takes, in order: with `worktrees`, a
 * worktree of each repo that can have one, and its setup command run there
 * if it has one; a repo that can't (a plain folder) is used in place. A
 * repo listed twice is planned once. Null if a repo no longer exists.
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
    const worktree = input.worktrees && repoTypeTraits[repo.type].worktrees;
    plan.push({
      repo,
      worktree: worktree
        ? {
            id: `worktree:${id}`,
            label: `Create a worktree of ${repo.slug}`,
            command: null,
          }
        : null,
      setup:
        worktree && command !== ""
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
