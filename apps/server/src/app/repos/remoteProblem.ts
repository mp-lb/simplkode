import type { RepoType } from "@mp-lb/simplcode-app";
import { githubRemoteProblem } from "./githubRemoteProblem.ts";

/** Why `remoteUrl` doesn't fit a repo of `type`, or null if it does. */
export const remoteProblem = (
  type: RepoType,
  remoteUrl: string,
): string | null => {
  switch (type) {
    case "github":
      return githubRemoteProblem(remoteUrl);
  }
};
