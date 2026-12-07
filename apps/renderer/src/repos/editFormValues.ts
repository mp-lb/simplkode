import { type ResolvedRepo, withoutInherited } from "@mp-lb/simplkode-app"
import type { RepoFormValues } from "./RepoFormValues"

/**
 * The repo form's starting values for editing `repo`: its own overrides,
 * with the settings it inherits from its `.simplkode/config.yaml` left
 * empty, so saving keeps them inherited.
 */
export function editFormValues(repo: ResolvedRepo): RepoFormValues {
  return withoutInherited(
    {
      type: repo.type,
      slug: repo.slug,
      localPath: repo.localPath,
      remote: repo.remote ?? "",
      emoji: repo.emoji,
      description: repo.description,
      tags: repo.tags,
      setupCommand: repo.setupCommand,
    },
    repo.overrides
  )
}
