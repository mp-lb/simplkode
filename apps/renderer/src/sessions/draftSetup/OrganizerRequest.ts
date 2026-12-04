import type { RepoId } from "@mp-lb/simplcode-app"
import type { ModelChoice } from "@mp-lb/simplcode-sessions"

/** What the organizer is asked with: the message, and what the user has set (null where it picks). */
export type OrganizerRequest = {
  readonly text: string
  readonly label: string | null
  readonly tags: ReadonlyArray<string> | null
  readonly repoIds: ReadonlyArray<RepoId> | null
  readonly worktrees: boolean | null
  readonly model: ModelChoice | null
}
