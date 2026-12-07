import { REPO_CONFIG_RELATIVE_PATH } from "@mp-lb/simplcode-app"
import { ResetOverrideButton } from "./ResetOverrideButton"
import type { RepoFieldSource } from "./repoFieldSource"

/**
 * Beside a repo form field's label: where its value comes from (the repo's
 * config file, an app override of it, or the app alone), and, for an
 * override, a button resetting it to the file's value.
 */
export function FieldSource({
  source,
  field,
  onReset,
}: {
  source: RepoFieldSource
  /** The field's label, for screen readers. */
  field: string
  onReset: () => void
}) {
  if (source === null) return null

  const file = <code>{REPO_CONFIG_RELATIVE_PATH.split("/").pop()}</code>

  if (source === "override")
    return (
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <span>Overrides {file}</span>
        <ResetOverrideButton field={field} onReset={onReset} />
      </span>
    )

  return (
    <span className="text-xs text-muted-foreground">
      {source === "file" ? <>From {file}</> : "Set in app"}
    </span>
  )
}
