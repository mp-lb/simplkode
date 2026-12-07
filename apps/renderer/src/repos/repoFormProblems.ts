import {
  type Repo,
  type RepoId,
  repoTypeTraits,
  tagPattern,
} from "@mp-lb/simplkode-app"
import type { RepoFormValues } from "./RepoFormValues"

export type RepoFormProblems = Partial<Record<keyof RepoFormValues, string>>

/**
 * What stops `values` being saved as repo `id` (null for a new one): a slug that's empty, has
 * other characters than a tag may, or is another repo's (ignoring case), and
 * an empty local path, and, for a type with a remote, an empty remote.
 * Whether the remote fits the repo's type is the server's to check.
 */
export function repoFormProblems(
  values: RepoFormValues,
  id: RepoId | null,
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
  const remote = repoTypeTraits[values.type].remote
  if (remote && values.remote.trim() === "")
    problems.remote = `Give its ${remote.label}, such as ${remote.example}.`

  return problems
}
