import type { Repo } from "@mp-lb/simplkode-app";

/** A worktree a launch made, or reused from an earlier launch of its draft. */
export type MadeWorktree = {
  readonly repo: Repo;
  readonly path: string;
  readonly branch: string;
};
