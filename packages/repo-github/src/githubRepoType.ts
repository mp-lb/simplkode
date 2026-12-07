import type { RepoTypeDriver } from "@mp-lb/simplkode-repo-core";
import { cloneGithubRepo } from "./cloneGithubRepo.ts";
import { githubRemoteProblem } from "./githubRemoteProblem.ts";
import { recognizeGithubCheckout } from "./recognizeGithubCheckout.ts";

/** Git on GitHub. */
export const githubRepoType: RepoTypeDriver = {
  type: "github",
  remoteProblem: (remote) =>
    remote === null
      ? "A GitHub repo needs its owner and name."
      : githubRemoteProblem(remote),
  recognize: recognizeGithubCheckout,
  clone: cloneGithubRepo,
};
