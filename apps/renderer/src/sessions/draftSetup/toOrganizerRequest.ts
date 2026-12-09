import type { DraftSetup } from "./DraftSetup"
import { isUserSet } from "./isUserSet"
import { isWorthOrganizing } from "./isWorthOrganizing"
import type { OrganizerRequest } from "./OrganizerRequest"

/**
 * The organizer's request for a draft, or null when the message doesn't
 * say enough to go on (see `isWorthOrganizing`) or every field is already
 * set.
 */
export function toOrganizerRequest(
  setup: DraftSetup,
  text: string
): OrganizerRequest | null {
  if (!isWorthOrganizing(text)) return null

  const label = isUserSet(setup, "label") ? (setup.label ?? "") : null
  const tags = isUserSet(setup, "tags") ? setup.tags : null
  const repoIds = isUserSet(setup, "repos") ? setup.repoIds : null
  const worktrees = isUserSet(setup, "worktrees") ? setup.worktrees : null
  const model = isUserSet(setup, "model") ? setup.model : null
  const notes = isUserSet(setup, "notes") ? setup.notes : null

  if (
    label !== null &&
    tags !== null &&
    repoIds !== null &&
    worktrees !== null &&
    model !== null &&
    notes !== null
  )
    return null

  return {
    text: text.trim(),
    label,
    tags,
    repoIds,
    worktrees,
    model,
    notes,
  }
}
