import type { RepoTypeDriver } from "@mp-lb/simplcode-repo-core";
import { githubRemoteProblem } from "./githubRemoteProblem.ts";
import { recognizeGithubCheckout } from "./recognizeGithubCheckout.ts";

/** Git on GitHub. */
export const githubRepoType: RepoTypeDriver = {
  type: "github",
  label: "GitHub",
  remoteProblem: githubRemoteProblem,
  recognize: recognizeGithubCheckout,
};
