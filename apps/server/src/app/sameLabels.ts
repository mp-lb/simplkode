import type { SessionLabels } from "@mp-lb/simplkode-app";

/** Whether two sets of labels for a session say the same thing. */
export const sameLabels = (a: SessionLabels, b: SessionLabels) =>
  a.draftedBy === b.draftedBy &&
  a.snoozedUntil === b.snoozedUntil &&
  a.archived === b.archived &&
  a.archivedAt === b.archivedAt &&
  a.pinnedAt === b.pinnedAt &&
  a.pinPosition === b.pinPosition &&
  a.readAt === b.readAt &&
  a.notes === b.notes &&
  a.snoozeNote === b.snoozeNote &&
  a.tags.length === b.tags.length &&
  a.tags.every((tag, index) => tag === b.tags[index]) &&
  a.repos.length === b.repos.length &&
  a.repos.every(
    (repo, index) =>
      repo.id === b.repos[index]?.id &&
      repo.worktree === b.repos[index]?.worktree,
  );
