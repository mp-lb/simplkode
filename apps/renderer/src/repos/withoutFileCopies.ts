import {
  REPO_OVERRIDE_FIELDS,
  type RepoContent,
  type RepoOverrideField,
} from "@mp-lb/simplcode-app"
import type { repoFileValues } from "./repoFileValues"

const same = (
  a: string | ReadonlyArray<string>,
  b: string | ReadonlyArray<string>
) =>
  typeof a === "string" || typeof b === "string"
    ? a === b
    : a.length === b.length && a.every((value, index) => value === b[index])

/**
 * `content` with every override that only repeats its file's value emptied,
 * so the field keeps inheriting (and follows later edits to the file).
 */
export function withoutFileCopies<
  T extends Pick<RepoContent, RepoOverrideField>,
>(content: T, fileValues: ReturnType<typeof repoFileValues>): T {
  const next = { ...content }
  for (const field of REPO_OVERRIDE_FIELDS)
    if (fileValues[field].length > 0 && same(content[field], fileValues[field]))
      Object.assign(next, { [field]: field === "tags" ? [] : "" })
  return next
}
