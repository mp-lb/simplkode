import type { ExportedRepo, ResolvedRepo } from "@mp-lb/simplcode-app";

/**
 * `repo` as it's exported: its settings in effect and which the app
 * overrides, without the id and times this machine gave it or its file.
 */
export const toExportedRepo = (repo: ResolvedRepo): ExportedRepo => ({
  slug: repo.slug,
  localPath: repo.localPath,
  remote: repo.remote,
  type: repo.type,
  emoji: repo.emoji,
  description: repo.description,
  tags: repo.tags,
  setupCommand: repo.setupCommand,
  pinned: repo.pinned,
  overrides: repo.overrides,
});
