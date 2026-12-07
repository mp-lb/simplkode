import type { RepoContent } from "./Repo.ts";
import type { RepoFileConfig } from "./RepoFileConfig.ts";
import { repoTypeTraits } from "./repoTypeTraits.ts";

/**
 * Turns a repo's settings into the clean shape written to
 * `<repo>/.simplkode/config.yaml`, omitting empty or inapplicable fields.
 */
export function toRepoFileConfig(
  repo: Pick<
    RepoContent,
    | "slug"
    | "type"
    | "remote"
    | "emoji"
    | "description"
    | "tags"
    | "setupCommand"
  >,
): RepoFileConfig {
  const traits = repoTypeTraits[repo.type];
  const description = repo.description.trim();
  const tags = [...new Set(repo.tags)];
  const setupCommand = traits.worktrees ? repo.setupCommand.trim() : "";

  return {
    slug: repo.slug,
    type: repo.type,
    ...(traits.remote && repo.remote !== null ? { remote: repo.remote } : {}),
    ...(repo.emoji !== "" ? { emoji: repo.emoji } : {}),
    ...(description !== "" ? { description } : {}),
    ...(tags.length > 0 ? { tags } : {}),
    ...(setupCommand !== "" ? { setupCommand } : {}),
  };
}
