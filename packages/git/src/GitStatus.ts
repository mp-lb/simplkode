/** A changed file in a checkout: Git's two-letter code (such as ` M` or `??`) and its path. */
export type GitChange = { readonly code: string; readonly path: string };

/** A checkout's state, as `readStatus` reads it. */
export type GitStatus = {
  /** The current branch, or null when HEAD is detached. */
  readonly branch: string | null;
  /** The branch it tracks (such as `origin/main`), or null when it has none. */
  readonly upstream: string | null;
  /** Commits ahead of and behind the upstream; 0 without one. */
  readonly ahead: number;
  readonly behind: number;
  readonly changes: ReadonlyArray<GitChange>;
  /** The last commit, or null before the first. */
  readonly lastCommit: {
    readonly hash: string;
    readonly subject: string;
    readonly when: string;
  } | null;
};
