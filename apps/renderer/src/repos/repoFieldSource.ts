import { repoOverrides, type RepoOverrideField } from "@mp-lb/simplcode-app"
import type { repoFileValues } from "./repoFileValues"

/**
 * Where a repo form field's value comes from:
 * - `file`: inherited from `.simplcode/config.yaml`, nothing set in the app;
 * - `override`: set in the app, overriding a value the file also has;
 * - `app`: set in the app, the file having none;
 * - null: no value either way, or no config file to compare with.
 */
export type RepoFieldSource = "file" | "override" | "app" | null

export function repoFieldSource(
  field: RepoOverrideField,
  values: Parameters<typeof repoOverrides>[0],
  fileValues: ReturnType<typeof repoFileValues> | null
): RepoFieldSource {
  if (!fileValues) return null
  const own = repoOverrides(values).includes(field)
  const inFile = repoOverrides(fileValues).includes(field)
  if (own) return inFile ? "override" : "app"
  return inFile ? "file" : null
}
