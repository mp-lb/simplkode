import type { DraftSetup } from "./DraftSetup"
import { isUserSet } from "./isUserSet"

/**
 * Whether kicking off asks first: while the organizer picked any of the
 * label, tags, repos or worktrees, or there's no label yet (the one thing a chat
 * must have).
 */
export const needsConfirming = (setup: DraftSetup) =>
  !setup.label?.trim() ||
  !isUserSet(setup, "label") ||
  !isUserSet(setup, "tags") ||
  !isUserSet(setup, "repos") ||
  !isUserSet(setup, "worktrees")
