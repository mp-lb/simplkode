import type { DraftSetup } from "./DraftSetup"
import { isUserSet } from "./isUserSet"
import { isWorthOrganizing } from "./isWorthOrganizing"
import type { OrganizerRequest } from "./OrganizerRequest"

/**
 * The organizer's request for a draft, or null when the message doesn't
 * say enough to go on (see `isWorthOrganizing`).
 */
export function toOrganizerRequest(
  setup: DraftSetup,
  text: string
): OrganizerRequest | null {
  if (!isWorthOrganizing(text)) return null

  return {
    text: text.trim(),
    label: isUserSet(setup, "label") ? (setup.label ?? "") : null,
    tags: isUserSet(setup, "tags") ? setup.tags : null,
    repoIds: isUserSet(setup, "repos") ? setup.repoIds : null,
    worktrees: isUserSet(setup, "worktrees") ? setup.worktrees : null,
    model: isUserSet(setup, "model") ? setup.model : null,
  }
}
