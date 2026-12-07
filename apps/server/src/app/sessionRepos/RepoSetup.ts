import type { Repo, SetupStep } from "@mp-lb/simplkode-app";

/** What getting one repo ready for a session takes. */
export type RepoSetup = {
  readonly repo: Repo;
  /** Making its worktree, or null to work in its checkout. */
  readonly worktree: SetupStep | null;
  /** Running its setup command in the new worktree, or null when there's none to run. */
  readonly setup: (SetupStep & { readonly command: string }) | null;
};
