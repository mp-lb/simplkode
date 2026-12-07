import type { Repo } from "@mp-lb/simplkode-app";

/** A worktree a setup made, so it can be removed if the setup doesn't finish. */
export type MadeWorktree = {
  readonly repo: Repo;
  readonly path: string;
  readonly branch: string;
};
