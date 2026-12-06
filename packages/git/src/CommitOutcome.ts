/** How committing went: `committed`, or `nothing_to_commit` when there were no changes. */
export type CommitOutcome = {
  readonly status: "committed" | "nothing_to_commit";
  /** Git's summary of the commit, or why nothing was committed. */
  readonly message: string;
};
