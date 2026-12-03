import type { DraftSetup } from "./DraftSetup"
import { isUserSet } from "./isUserSet"
import type { OrganizerRequest } from "./OrganizerRequest"

/** The organizer's request for a draft, or null when there's no message to go on. */
export function toOrganizerRequest(
  setup: DraftSetup,
  text: string
): OrganizerRequest | null {
  if (text.trim() === "") return null

  return {
    text: text.trim(),
    label: isUserSet(setup, "label") ? (setup.label ?? "") : null,
    tags: isUserSet(setup, "tags") ? setup.tags : null,
    repoIds: isUserSet(setup, "repos") ? setup.repoIds : null,
    worktrees: isUserSet(setup, "worktrees") ? setup.worktrees : null,
  }
}
