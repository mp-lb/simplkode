import type { RepoFileConfig } from "@mp-lb/simplkode-app"

/** The overridable settings `<repo>/.simplkode/config.yaml` gives, empty where it gives none. */
export function repoFileValues(fileConfig: RepoFileConfig | null) {
  return {
    emoji: fileConfig?.emoji ?? "",
    description: fileConfig?.description?.trim() ?? "",
    tags: fileConfig?.tags ?? [],
    setupCommand: fileConfig?.setupCommand?.trim() ?? "",
  }
}
