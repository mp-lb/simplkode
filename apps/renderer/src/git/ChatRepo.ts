import type { Repo } from "@mp-lb/simplcode-app"

/** One of a chat's repos, and its worktree's path, or null in the repo's checkout. */
export type ChatRepo = { readonly repo: Repo; readonly worktree: string | null }
