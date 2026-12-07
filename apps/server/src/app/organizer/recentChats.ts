import type { Repo, SessionLabels } from "@mp-lb/simplkode-app";
import type { Session } from "@mp-lb/simplkode-sessions";
import type { RecentChat } from "./RecentChat.ts";

/** How many recent chats the organizer is shown. */
const RECENT_CHATS = 50;

/**
 * The chats the organizer is shown, so a new label stands apart and it can
 * see which tags and repos go together: the newest top-level chats that
 * aren't archived, each with its label, tags and repos.
 */
export function recentChats(input: {
  readonly sessions: ReadonlyArray<Session>;
  readonly labels: ReadonlyArray<SessionLabels>;
  readonly repos: ReadonlyArray<Repo>;
}): Array<RecentChat> {
  const labelsById = new Map(input.labels.map((l) => [l.id, l]));
  const slugs = new Map(input.repos.map((repo) => [repo.id, repo.slug]));

  return input.sessions
    .filter(
      (session) =>
        session.parentId === null && !labelsById.get(session.id)?.archived,
    )
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, RECENT_CHATS)
    .map((session) => {
      const labels = labelsById.get(session.id);
      return {
        label: session.title,
        tags: labels?.tags ?? [],
        repos: (labels?.repos ?? []).flatMap((r) => slugs.get(r.id) ?? []),
      };
    });
}
