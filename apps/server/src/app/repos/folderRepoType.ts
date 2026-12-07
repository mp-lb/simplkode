import type { RepoTypeDriver } from "@mp-lb/simplkode-repo-core";

/**
 * A plain folder: where the agent finds the files, with no remote and no
 * Git needed. Any folder could be one, so finding repos never offers it;
 * it's added by hand.
 */
export const folderRepoType: RepoTypeDriver = {
  type: "folder",
  remoteProblem: (remote) =>
    remote === null ? null : "A plain folder has no remote.",
};
