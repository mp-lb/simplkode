import type { Repo } from "@mp-lb/simplcode-app"
import { tagPattern } from "@mp-lb/simplcode-app"
import type { RepoFormValues } from "./RepoFormValues"

export type RepoFormProblems = Partial<Record<keyof RepoFormValues, string>>

/**
 * What stops `values` being saved as repo `id`: a slug that's empty, has
 * other characters than a tag may, or is another repo's (ignoring case), and
 * an empty local path or remote URL.
 */
export function repoFormProblems(
  values: RepoFormValues,
  id: string,
  repos: ReadonlyArray<Repo>
): RepoFormProblems {
  const problems: RepoFormProblems = {}
  const slug = values.slug.trim()

  if (slug === "") problems.slug = "Give it a slug."
  else if (!tagPattern.test(slug))
    problems.slug = "Use only letters, numbers, underscores and hyphens."
  else if (
    repos.some(
      (repo) => repo.id !== id && repo.slug.toLowerCase() === slug.toLowerCase()
    )
  )
    problems.slug = "Another repo has this slug."

  if (values.localPath.trim() === "")
    problems.localPath = "Give its local path."
  if (values.remoteUrl.trim() === "")
    problems.remoteUrl = "Give its remote URL."

  return problems
}
