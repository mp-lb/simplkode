import type { DraftField, RepoId } from "@mp-lb/simplcode-app"
import type { ModelChoice } from "@mp-lb/simplcode-sessions"

/**
 * What a new chat will be: its label, tags, repos and model, whether it
 * works in worktrees, and which of those the user has set. The organizer
 * fills in the rest as the message is written.
 */
export type DraftSetup = {
  /** The chat's label, or null when there's none yet. */
  readonly label: string | null
  readonly tags: ReadonlyArray<string>
  readonly repoIds: ReadonlyArray<RepoId>
  readonly worktrees: boolean
  /** The model to send with, or null for whatever the user's default picks. */
  readonly model: ModelChoice | null
  readonly userSet: ReadonlyArray<DraftField>
}
