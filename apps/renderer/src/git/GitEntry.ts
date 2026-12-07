import type { GitRepoStatus } from "@mp-lb/simplkode-app"

/** One row of the git list: a bulk action, or a repo. */
export type GitEntry =
  | { readonly kind: "commitAll" | "syncAll"; readonly enabled: boolean }
  | { readonly kind: "repo"; readonly status: GitRepoStatus }
