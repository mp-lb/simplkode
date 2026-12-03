import type { RepoId } from "@mp-lb/simplcode-app"

/** What the organizer is asked with: the message, and what the user has set (null where it picks). */
export type OrganizerRequest = {
  readonly text: string
  readonly label: string | null
  readonly tags: ReadonlyArray<string> | null
  readonly repoIds: ReadonlyArray<RepoId> | null
  readonly worktrees: boolean | null
}
