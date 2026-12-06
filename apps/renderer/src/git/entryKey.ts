import type { GitEntry } from "./GitEntry"

/** A row's stable key: the bulk action's kind, or the repo's id. */
export const entryKey = (entry: GitEntry): string =>
  entry.kind === "repo" ? entry.status.repoId : entry.kind
