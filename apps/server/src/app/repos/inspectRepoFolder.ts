import { stat } from "node:fs/promises";
import { join } from "node:path";
import { tagPattern, type FoundRepo } from "@mp-lb/simplcode-app";
import { gitOrigin } from "./gitOrigin.ts";
import { githubRemoteProblem } from "./githubRemoteProblem.ts";
import { sshRemoteToUrl } from "./sshRemoteToUrl.ts";

const isUrl = (value: string) => {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
};

const cannot = (name: string, problem: string): FoundRepo => ({
  name,
  repo: null,
  problem,
});

/**
 * The repo folder `name` (at `path`, written `localPath` as the user would)
 * would be added as, or why it can't be. Only a standard GitHub checkout
 * passes: its own `.git` folder (not a worktree or submodule) and an
 * `origin` naming a GitHub repo. Its name becomes the slug.
 */
export async function inspectRepoFolder(
  name: string,
  path: string,
  localPath: string,
): Promise<FoundRepo> {
  if (!tagPattern.test(name))
    return cannot(
      name,
      "Its name can't be a slug: use only letters, numbers, underscores and hyphens.",
    );

  const git = await stat(join(path, ".git")).catch(() => null);
  if (!git) return cannot(name, "It isn't a Git repo.");
  if (!git.isDirectory())
    return cannot(name, "It's a Git worktree or submodule, not a checkout.");

  const origin = await gitOrigin(path);
  if (!origin) return cannot(name, "It has no origin remote.");

  const remoteUrl = sshRemoteToUrl(origin);
  if (!isUrl(remoteUrl))
    return cannot(name, `Its origin isn't a URL: ${origin}`);
  const problem = githubRemoteProblem(remoteUrl);
  if (problem) return cannot(name, problem);

  return {
    name,
    repo: { slug: name, localPath, remoteUrl, type: "github", tags: [] },
    problem: null,
  };
}
