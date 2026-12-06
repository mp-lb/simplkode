import type { RepoId } from "@mp-lb/simplcode-app"

/** A repo a git action runs in, listed before its result arrives. */
export type GitRow = { readonly repoId: RepoId; readonly slug: string }
