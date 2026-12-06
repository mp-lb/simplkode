import {
  REPO_CONFIG_RELATIVE_PATH,
  type RepoFileConfig,
} from "@mp-lb/simplcode-app"

const DEFAULT_SETUP_HINT =
  "Runs in each new worktree before the agent starts. Leave it empty to skip setup."

const DEFAULT_DESCRIPTION_HINT =
  "One sentence on what it is, so preparation can tell when a chat needs it."

/** Hints for the repo form's fields when `<repo>/.simplcode/config.yaml` is present. */
export function repoConfigHints(
  fileConfig: RepoFileConfig | null,
  values: {
    readonly description: string
    readonly setupCommand: string
    readonly tags: ReadonlyArray<string>
  }
) {
  const fileSetup = fileConfig?.setupCommand?.trim() ?? ""
  const appSetup = values.setupCommand.trim()
  const setupPlaceholder = fileSetup !== "" ? fileSetup : "pnpm install"

  const setupHint =
    fileSetup === ""
      ? DEFAULT_SETUP_HINT
      : appSetup === ""
        ? `Using repo settings (${fileSetup}). Set a command here to override.`
        : `Overrides ${REPO_CONFIG_RELATIVE_PATH} (${fileSetup}). Leave empty to use repo settings.`

  const fileDescription = fileConfig?.description?.trim() ?? ""

  const descriptionPlaceholder =
    fileDescription !== "" ? fileDescription : "What this repo is"

  const descriptionHint =
    fileDescription === ""
      ? DEFAULT_DESCRIPTION_HINT
      : values.description.trim() === ""
        ? "Using repo settings. Write one here to override."
        : `Overrides ${REPO_CONFIG_RELATIVE_PATH}. Leave empty to use repo settings.`

  const fileTags = fileConfig?.tags ?? []

  const tagsHint =
    fileTags.length === 0
      ? null
      : values.tags.length === 0
        ? `Using repo settings (${fileTags.join(", ")}). Add tags here to override.`
        : `Overrides ${REPO_CONFIG_RELATIVE_PATH} (${fileTags.join(", ")}). Clear tags to use repo settings.`

  return {
    descriptionPlaceholder,
    descriptionHint,
    setupPlaceholder,
    setupHint,
    tagsHint,
  }
}
