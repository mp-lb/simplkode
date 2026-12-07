import type { Repo, SessionLabels, SessionRepo } from "@mp-lb/simplkode-app";
import type { SessionId } from "@mp-lb/simplkode-sessions";

export type SessionRepoEntry = {
  readonly repo: Repo;
  readonly link: SessionRepo;
};

/**
 * A session's linked repos that still exist, in the same order as `repos`
 * (matching `SessionRepos` in the renderer).
 */
export function sessionRepoEntries(
  sessionId: SessionId,
  labels: ReadonlyArray<SessionLabels>,
  repos: ReadonlyArray<Repo>,
): ReadonlyArray<SessionRepoEntry> {
  const links = labels.find((entry) => entry.id === sessionId)?.repos ?? [];
  if (links.length === 0) return [];
  return repos.flatMap((repo) => {
    const link = links.find((entry) => entry.id === repo.id);
    return link ? [{ repo, link }] : [];
  });
}
