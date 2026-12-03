import type { FoundRepos, Repo } from "@mp-lb/simplcode-app"
import { fuzzyFilter } from "../lib/fuzzyFilter"

/**
 * The repos and found folders matching `query`, best first: repos by slug,
 * tags or path, folders by name.
 */
export function searchRepos(
  repos: ReadonlyArray<Repo>,
  found: FoundRepos | null,
  query: string
): { repos: ReadonlyArray<Repo>; found: FoundRepos | null } {
  return {
    repos: fuzzyFilter(
      repos,
      query,
      (repo) => repo.slug,
      (repo) => [...repo.tags, repo.localPath]
    ),
    found: found && {
      ...found,
      repos: fuzzyFilter(found.repos, query, (folder) => folder.name),
    },
  }
}
