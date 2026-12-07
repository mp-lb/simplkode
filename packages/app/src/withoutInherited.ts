import type { RepoContent } from "./Repo.ts";
import {
  REPO_OVERRIDE_FIELDS,
  type RepoOverrideField,
} from "./RepoOverrideField.ts";

const empty = {
  emoji: "",
  description: "",
  tags: [],
  setupCommand: "",
} as const satisfies Pick<RepoContent, RepoOverrideField>;

/**
 * `repo` with every overridable field not in `overrides` emptied, so it's
 * inherited from the repo's `.simplkode/config.yaml` instead of stored.
 */
export const withoutInherited = <
  T extends Pick<RepoContent, RepoOverrideField>,
>(
  repo: T,
  overrides: ReadonlyArray<RepoOverrideField>,
): T => {
  const kept = new Set(overrides);
  const next = { ...repo };
  for (const field of REPO_OVERRIDE_FIELDS)
    if (!kept.has(field)) Object.assign(next, { [field]: empty[field] });
  return next;
};
