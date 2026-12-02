import type { RepoId } from "@mp-lb/simplcode-app"
import { atomWithStorage } from "jotai/utils"

/** The repos (and whether in worktrees) the last new chat started with. */
export type RepoSelection = {
  readonly repoIds: ReadonlyArray<RepoId>
  readonly worktrees: boolean
}

/**
 * The last new chat's repos, remembered on this machine. A new chat doesn't
 * start with them, but offers them in one click.
 */
export const lastReposAtom = atomWithStorage<RepoSelection | null>(
  "simplcode:last-repos",
  null,
  undefined,
  { getOnInit: true }
)
