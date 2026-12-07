import type { RepoOverrideField } from "@mp-lb/simplcode-app"
import type { repoFileValues } from "./repoFileValues"

/**
 * How the repo form shows a field `.simplcode/config.yaml` can set:
 * - `inherited`: read-only, showing the file's value, until overridden;
 * - `override`: editable, overriding the file's value, until reset;
 * - `own`: a plain field, the file having no value for it.
 */
export type RepoFieldMode = "inherited" | "override" | "own"

export function repoFieldMode(
  field: RepoOverrideField,
  overriding: ReadonlySet<RepoOverrideField>,
  fileValues: ReturnType<typeof repoFileValues>
): RepoFieldMode {
  const inFile = fileValues[field].length > 0
  if (!inFile) return "own"
  return overriding.has(field) ? "override" : "inherited"
}
