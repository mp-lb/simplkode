import {
  type Repo,
  type RepoId,
  RemoteUrl,
  repoTypeTraits,
  tagPattern,
} from "@mp-lb/simplcode-app"
import * as Schema from "effect/Schema"
import type { RepoFormValues } from "./RepoFormValues"

const isRemoteUrl = Schema.is(RemoteUrl)

export type RepoFormProblems = Partial<Record<keyof RepoFormValues, string>>

/**
 * What stops `values` being saved as repo `id` (null for a new one): a slug that's empty, has
 * other characters than a tag may, or is another repo's (ignoring case), and
 * an empty local path, and, for a type with a remote, a remote URL that
 * isn't a URL. Whether the remote fits the repo's type is the server's to
 * check.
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
  const remoteUrl = values.remoteUrl.trim()
  if (!repoTypeTraits[values.type].remote) return problems
  if (remoteUrl === "") problems.remoteUrl = "Give its remote URL."
  else if (!isRemoteUrl(remoteUrl))
    problems.remoteUrl = "Use a URL, such as https://github.com/acme/app."

  return problems
}
