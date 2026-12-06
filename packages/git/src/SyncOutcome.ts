/**
 * How syncing a branch went:
 * - `synced`: pulled (fast-forward only) and pushed;
 * - `published`: the branch had no upstream, so it was pushed and now tracks one;
 * - `needs_publish`: the branch has no upstream, and publishing wasn't asked for;
 * - `dirty`: there are uncommitted changes, so nothing was done;
 * - `detached`: HEAD isn't on a branch, so nothing was done.
 */
export type SyncOutcome = {
  readonly status:
    | "synced"
    | "published"
    | "needs_publish"
    | "dirty"
    | "detached";
  readonly branch: string | null;
  /** What Git said, or why nothing was done. */
  readonly message: string;
};
