import type { ExportedRepo, Repo, RepoImportPlan } from "@mp-lb/simplkode-app";
import { changedRepoFields } from "./changedRepoFields.ts";
import { importedRepo, storedRepo } from "./storedRepo.ts";

/** What importing `incoming` into `current` does, and the changes to make. */
export interface RepoImportChanges {
  readonly plan: RepoImportPlan;
  readonly adds: ReadonlyArray<ExportedRepo>;
  /** Each existing repo with what it becomes; it keeps its own slug. */
  readonly updates: ReadonlyArray<{
    readonly repo: Repo;
    readonly next: ExportedRepo;
  }>;
  readonly removals: ReadonlyArray<Repo>;
}

/**
 * Merges `incoming` into `current` by slug, ignoring case: repos it lacks
 * are added and changed fields updated. Repos only in `current` are removed
 * when `prune` asks, and kept otherwise. Only the values the export says
 * the app overrides are stored (see `importedRepo`). Tags are deduplicated,
 * as saving does.
 */
export const planRepoImport = (
  current: ReadonlyArray<Repo>,
  incoming: ReadonlyArray<ExportedRepo>,
  prune: boolean,
): RepoImportChanges => {
  const bySlug = new Map(
    current.map((repo) => [repo.slug.toLowerCase(), repo]),
  );
  const incomingSlugs = new Set(
    incoming.map((repo) => repo.slug.toLowerCase()),
  );
  const adds: Array<ExportedRepo> = [];
  const updates: Array<{ repo: Repo; next: ExportedRepo }> = [];
  const updated: Array<RepoImportPlan["updated"][number]> = [];
  let unchanged = 0;

  for (const repo of incoming) {
    const values = importedRepo(repo);
    const next = { ...values, tags: [...new Set(values.tags)] };
    const existing = bySlug.get(repo.slug.toLowerCase());
    if (!existing) {
      adds.push(next);
      continue;
    }
    const fields = changedRepoFields(storedRepo(existing), next);
    if (fields.length === 0) {
      unchanged++;
      continue;
    }
    updates.push({ repo: existing, next: { ...next, slug: existing.slug } });
    updated.push({ slug: existing.slug, fields });
  }

  const removals = prune
    ? current.filter((repo) => !incomingSlugs.has(repo.slug.toLowerCase()))
    : [];

  return {
    plan: {
      added: adds.map((repo) => repo.slug),
      updated,
      removed: removals.map((repo) => repo.slug),
      unchanged,
    },
    adds,
    updates,
    removals,
  };
};
