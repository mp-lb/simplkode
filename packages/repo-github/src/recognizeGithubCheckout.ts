import { checkoutKind, remoteUrl, sshRemoteToUrl } from "@mp-lb/simplcode-git";
import { RepoNotRecognized } from "@mp-lb/simplcode-repo-core";
import * as Effect from "effect/Effect";
import { githubRemoteProblem } from "./githubRemoteProblem.ts";

const notRecognized = (message: string) =>
  Effect.fail(new RepoNotRecognized({ message }));

const isUrl = (value: string) => {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
};

/**
 * The remote URL of a standard GitHub checkout at `folder`: its own `.git`
 * folder (not a worktree or submodule) and an `origin` naming a GitHub
 * repo. Git's short SSH form comes back as an `ssh://` URL.
 */
export const recognizeGithubCheckout = (folder: string) =>
  Effect.gen(function* () {
    const kind = yield* checkoutKind(folder);
    if (kind === "none") return yield* notRecognized("It isn't a Git repo.");
    if (kind === "linked")
      return yield* notRecognized(
        "It's a Git worktree or submodule, not a checkout.",
      );

    const origin = yield* remoteUrl(folder).pipe(
      Effect.catch((error) => notRecognized(error.message)),
    );

    if (!origin) return yield* notRecognized("It has no origin remote.");

    const url = sshRemoteToUrl(origin);
    if (!isUrl(url))
      return yield* notRecognized(`Its origin isn't a URL: ${origin}`);
    const problem = githubRemoteProblem(url);
    if (problem) return yield* notRecognized(problem);

    return { remoteUrl: url };
  });
