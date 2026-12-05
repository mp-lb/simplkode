import type { Repo } from "./Repo.ts";
import type { RepoFileConfig } from "./RepoFileConfig.ts";
import { repoTypeTraits } from "./repoTypeTraits.ts";

/**
 * Combines a repo's app settings with its `.simplcode/config.yaml`: app
 * settings take priority, and empty/unset app fields fall back to the file.
 */
export function mergeRepoConfig(
  repo: Repo,
  fileConfig: RepoFileConfig | null,
): Repo {
  if (!fileConfig) return repo;

  const traits = repoTypeTraits[repo.type];

  const remote =
    repo.remote !== null
      ? repo.remote
      : traits.remote
        ? (fileConfig.remote ?? null)
        : null;

  const tags =
    repo.tags.length > 0
      ? repo.tags
      : fileConfig.tags
        ? [...new Set(fileConfig.tags)]
        : [];

  const setupCommand =
    repo.setupCommand.trim() !== ""
      ? repo.setupCommand
      : traits.worktrees
        ? (fileConfig.setupCommand?.trim() ?? "")
        : "";

  return {
    ...repo,
    remote,
    tags,
    setupCommand,
  };
}
