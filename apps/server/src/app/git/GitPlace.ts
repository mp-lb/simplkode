import type { Repo } from "@mp-lb/simplkode-app";

/** A repo and the folder a git call works in: a session's worktree, or the repo's checkout. */
export type GitPlace = {
  readonly repo: Repo;
  readonly folder: string;
  readonly worktree: boolean;
};
