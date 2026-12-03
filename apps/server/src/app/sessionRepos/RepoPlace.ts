/** Where a session works on one repo, as its instructions describe it. */
export type RepoPlace = {
  readonly slug: string;
  /** Where it's pushed to, or null for a type with no remote. */
  readonly remoteUrl: string | null;
  /** The repo's own checkout (or a plain folder itself), as an absolute path. */
  readonly checkout: string;
  /** The worktree the session works in, or null to work in the checkout. */
  readonly worktree: { readonly path: string; readonly branch: string } | null;
};
