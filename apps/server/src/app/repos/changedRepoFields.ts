import {
  EXPORTED_REPO_FIELDS,
  type ExportedRepo,
  type ExportedRepoField,
} from "@mp-lb/simplkode-app";

const sameValue = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((value, index) => value === b[index])
    : a === b;

/** The fields `next` would change in `current`, in the order they're reported. */
export const changedRepoFields = (
  current: ExportedRepo,
  next: ExportedRepo,
): ReadonlyArray<ExportedRepoField> =>
  EXPORTED_REPO_FIELDS.filter(
    (field) => !sameValue(current[field], next[field]),
  );
