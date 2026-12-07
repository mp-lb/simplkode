import {
  withoutInherited,
  type ExportedRepo,
  type Repo,
} from "@mp-lb/simplcode-app";

/** What the app stores for `repo`, in the exported shape an import compares. */
export const storedRepo = (repo: Repo): ExportedRepo => ({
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

/**
 * What the app stores for an imported `repo`: the values it overrides, the
 * rest left empty to come from its `.simplcode/config.yaml`. An export
 * without `overrides` (an older one) holds only the app's own values.
 */
export const importedRepo = ({
  overrides,
  ...repo
}: ExportedRepo): ExportedRepo =>
  overrides === undefined ? repo : withoutInherited(repo, overrides);
