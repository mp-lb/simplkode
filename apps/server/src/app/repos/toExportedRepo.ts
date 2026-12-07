import type { ExportedRepo, Repo } from "@mp-lb/simplcode-app";

/** `repo` as it's exported: without the id and times this machine gave it. */
export const toExportedRepo = (repo: Repo): ExportedRepo => ({
  slug: repo.slug,
  localPath: repo.localPath,
  remote: repo.remote,
  type: repo.type,
  emoji: repo.emoji,
  description: repo.description,
  tags: repo.tags,
  setupCommand: repo.setupCommand,
  pinned: repo.pinned,
});
