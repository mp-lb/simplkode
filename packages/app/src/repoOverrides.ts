import type { RepoContent } from "./Repo.ts";
import {
  REPO_OVERRIDE_FIELDS,
  type RepoOverrideField,
} from "./RepoOverrideField.ts";

type OverridableValues = Pick<RepoContent, RepoOverrideField>;

const isSet = (value: string | ReadonlyArray<string>): boolean =>
  typeof value === "string" ? value.trim() !== "" : value.length > 0;

/** The fields `repo` (as the app stores it) overrides, rather than inheriting from its file. */
export const repoOverrides = (
  repo: OverridableValues,
): ReadonlyArray<RepoOverrideField> =>
  REPO_OVERRIDE_FIELDS.filter((field) => isSet(repo[field]));
