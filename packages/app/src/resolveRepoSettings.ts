import { mergeRepoConfig } from "./mergeRepoConfig.ts";
import type { Repo } from "./Repo.ts";
import type { RepoConfigStatus } from "./RepoConfigStatus.ts";
import type { ResolvedRepo } from "./ResolvedRepo.ts";
import { repoOverrides } from "./repoOverrides.ts";

/** `repo` (as the app stores it) resolved against its file's `config`. */
export const resolveRepoSettings = (
  repo: Repo,
  config: RepoConfigStatus,
): ResolvedRepo => ({
  ...mergeRepoConfig(repo, config._tag === "loaded" ? config.config : null),
  overrides: repoOverrides(repo),
  config,
});
