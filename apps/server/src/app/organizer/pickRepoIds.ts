import type { Repo, RepoId } from "@mp-lb/simplcode-app";

/** The ids of the repos `slugs` name (ignoring case), each once; unknown slugs are dropped. */
export function pickRepoIds(
  slugs: ReadonlyArray<string>,
  repos: ReadonlyArray<Repo>,
): Array<RepoId> {
  const bySlug = new Map(repos.map((repo) => [repo.slug.toLowerCase(), repo.id]));
  const ids = slugs.flatMap((slug) => bySlug.get(slug.trim().toLowerCase()) ?? []);
  return [...new Set(ids)];
}
