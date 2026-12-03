import type { DraftField, RepoId } from "@mp-lb/simplcode-app"

/**
 * What a new chat will be: its label, tags and repos, whether it works in
 * worktrees, and which of those the user has set. The organizer fills in
 * the rest as the message is written.
 */
export type DraftSetup = {
  /** The chat's label, or null when there's none yet. */
  readonly label: string | null
  readonly tags: ReadonlyArray<string>
  readonly repoIds: ReadonlyArray<RepoId>
  readonly worktrees: boolean
  readonly userSet: ReadonlyArray<DraftField>
}
